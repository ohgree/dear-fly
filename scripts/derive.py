import argparse
import itertools
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import pandas as pd
import scipy.sparse as sp

GROUPS = {
    "sugar": "sugar",
    "bitter": "bitter",
    "salt": "high_salt/heavy_metal",
    "glu": "glutamate",
    "water": "water",
    "fizz": "taste peg",
}

DT = 0.1
DURATION = 500.0
RATE = 150.0
DELAY = 18
V_REST = -52.0
V_THRESHOLD = -45.0
TAU_M = 20.0
TAU_SYN = 5.0
REFRACTORY = 2.2
W_SYN = 0.275
W_POISSON = 68.75
EM = np.exp(-DT / TAU_M)
EG = np.exp(-DT / TAU_SYN)
CG = (TAU_SYN / (TAU_M - TAU_SYN)) * (EM - EG)

MAP_SIZE = 1000
Z_PER_XY = 10
BACKGROUND = 6000

brain = None


def simulate(weights, stim, seed):
    n = weights.shape[0]
    rng = np.random.default_rng(seed)
    v = np.full(n, V_REST)
    g = np.zeros(n)
    rest = np.zeros(n)
    refractory = np.full(n, REFRACTORY)
    refractory[stim] = 0
    queue = np.zeros((DELAY, n))
    counts = np.zeros(n, int)
    for step in range(int(DURATION / DT)):
        slot = step % DELAY
        g += queue[slot]
        queue[slot] = 0
        awake = rest <= 0
        v_next = V_REST + (v - V_REST) * EM + g * CG
        g_next = g * EG
        v[awake] = v_next[awake]
        g[awake] = g_next[awake]
        rest -= DT
        kicked = rng.random(len(stim)) < RATE * DT / 1000
        v[stim[kicked]] += W_POISSON
        fired = np.nonzero(v > V_THRESHOLD)[0]
        if len(fired):
            v[fired] = V_REST
            g[fired] = 0
            rest[fired] = refractory[fired]
            counts[fired] += 1
            queue[slot] += np.asarray(weights[:, fired].sum(axis=1)).ravel()
    return counts


class Brain:
    def __init__(self, model, annotations):
        model = Path(model)
        self.ids = pd.read_csv(model / "Completeness_783.csv", index_col=0).index.values
        self.edges = pd.read_parquet(model / "Connectivity_783.parquet")
        self.cells = pd.read_csv(annotations, sep="\t", low_memory=False).set_index(
            "root_id"
        )
        self.n = len(self.ids)
        self.weights = sp.csc_matrix(
            (
                self.edges["Excitatory x Connectivity"].values * W_SYN,
                (
                    self.edges["Postsynaptic_Index"].values,
                    self.edges["Presynaptic_Index"].values,
                ),
            ),
            shape=(self.n, self.n),
        )
        index = {root: i for i, root in enumerate(self.ids)}
        self.groups = {
            name: np.array(
                [
                    index[root]
                    for root in self.cells.index[
                        (self.cells.cell_class == "gustatory")
                        & (self.cells.cell_sub_class == label)
                    ]
                    if root in index
                ]
            )
            for name, label in GROUPS.items()
        }

    def stim(self, mix):
        return np.unique(np.concatenate([self.groups[name] for name in mix]))


def load(model, annotations):
    global brain
    brain = Brain(model, annotations)


def whole(job):
    mix, seed = job
    return simulate(brain.weights, brain.stim(mix), seed)


def mixes():
    return [
        mix
        for size in range(1, len(GROUPS) + 1)
        for mix in itertools.combinations(GROUPS, size)
    ]


def select(brain, runs, runaway):
    active = np.zeros(brain.n, bool)
    for (mix, _), counts in runs.items():
        active[brain.stim(mix)] = True
        if (counts > 0).sum() <= runaway:
            active |= counts > 0
    return np.nonzero(active)[0]


def export(brain, chosen):
    local = {index: i for i, index in enumerate(chosen)}
    inside = brain.edges[
        brain.edges.Presynaptic_Index.isin(local)
        & brain.edges.Postsynaptic_Index.isin(local)
    ]
    cells = brain.cells
    own = cells.reindex(brain.ids[chosen])
    back = cells.sample(BACKGROUND, random_state=1)
    place = lambda frame, axis: (
        frame[f"soma_{axis}"].fillna(frame[f"pos_{axis}"]).values.astype(float)
    )
    spans = {
        axis: (np.nanmin(place(cells, axis)), np.nanmax(place(cells, axis)))
        for axis in "xyz"
    }
    shown = {
        axis: np.r_[place(own, axis), place(back, axis)] for axis in "xy"
    }
    low = {axis: np.nanmin(shown[axis]) for axis in "xy"}
    high = {axis: np.nanmax(shown[axis]) for axis in "xy"}
    low["z"] = spans["z"][0] * Z_PER_XY
    high["z"] = spans["z"][1] * Z_PER_XY
    scale = MAP_SIZE / max(high["x"] - low["x"], high["y"] - low["y"])
    stretch = {"x": 1, "y": 1, "z": Z_PER_XY}
    units = lambda frame, axis: (
        np.nan_to_num(
            np.round((place(frame, axis) * stretch[axis] - low[axis]) * scale), nan=-1
        )
        .astype(int)
        .tolist()
    )
    return {
        "n": len(chosen),
        "x": units(own, "x"),
        "y": units(own, "y"),
        "z": units(own, "z"),
        "t": own.cell_type.fillna(own.hemibrain_type).fillna("").astype(str).tolist(),
        "s": own.super_class.fillna("").astype(str).tolist(),
        "pre": inside.Presynaptic_Index.map(local).tolist(),
        "post": inside.Postsynaptic_Index.map(local).tolist(),
        "w": inside["Excitatory x Connectivity"].astype(int).tolist(),
        "stim": {
            name: [local[i] for i in members] for name, members in brain.groups.items()
        },
        "bx": units(back, "x"),
        "by": units(back, "y"),
        "bz": units(back, "z"),
        "w_": round((high["x"] - low["x"]) * scale),
        "h_": round((high["y"] - low["y"]) * scale),
        "d_": round((high["z"] - low["z"]) * scale),
    }


def circuit(fly):
    return sp.csc_matrix(
        (np.array(fly["w"]) * W_SYN, (fly["post"], fly["pre"])),
        shape=(fly["n"], fly["n"]),
    )


def compare(brain, chosen, fly, runs, runaway):
    weights = circuit(fly)
    outside = np.ones(brain.n, bool)
    outside[chosen] = False
    total = stray = 0
    correlations = []
    for (mix, seed), full in runs.items():
        if (full > 0).sum() > runaway:
            continue
        stim = np.unique(np.concatenate([fly["stim"][name] for name in mix]))
        small = simulate(weights, stim, seed)
        total += full.sum()
        stray += full[outside].sum()
        correlations.append(np.corrcoef(full[chosen], small)[0, 1])
    return 1 - stray / total, min(correlations)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("model", help="folder of philshiu/Drosophila_brain_model")
    parser.add_argument("annotations", help="Supplemental_file1_neuron_annotations.tsv")
    parser.add_argument("--out", default=Path(__file__).parent / "../public/fly.json")
    parser.add_argument("--seeds", type=int, default=8)
    parser.add_argument("--checks", type=int, default=2)
    parser.add_argument("--runaway", type=int, default=2000)
    parser.add_argument("--workers", type=int, default=4)
    args = parser.parse_args()

    load(args.model, args.annotations)
    jobs = [
        (mix, seed) for mix in mixes() for seed in range(args.seeds + args.checks)
    ]
    with ProcessPoolExecutor(
        args.workers, initializer=load, initargs=(args.model, args.annotations)
    ) as pool:
        counts = dict(zip(jobs, pool.map(whole, jobs)))
    for (mix, seed), run in counts.items():
        print("+".join(mix), seed, (run > 0).sum(), run.sum(), flush=True)

    derived = {job: run for job, run in counts.items() if job[1] < args.seeds}
    held = {job: run for job, run in counts.items() if job[1] >= args.seeds}
    chosen = select(brain, derived, args.runaway)
    fly = export(brain, chosen)
    Path(args.out).write_text(json.dumps(fly, separators=(",", ":")))
    share, correlation = compare(brain, chosen, fly, held, args.runaway)
    print("neurons", fly["n"], "connections", len(fly["w"]))
    print("spikes inside the circuit", share)
    print("lowest spike count correlation", correlation)


if __name__ == "__main__":
    main()
