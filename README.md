# Dear Fly, Secure My Account

https://ohgree.dev/dear-fly/

Password generator powered by pseudo-organic tissue.

<img src="docs/demo.webp" width="600" alt="A low-poly fruit fly at a desk typing a password on a small monitor, with snacks beside the keyboard" />

## Run it

```sh
pnpm install
pnpm dev
```

## How a password is made

1. The browser draws a 256-bit seed and the stimulus timing.
2. The taste neurons for the chosen snacks are driven at 150 Hz in a leaky integrate-and-fire model of 1,981 neurons and 130,817 connections for 0.5 simulated seconds.
3. The seed and the full spike record are hashed with SHA-256 to pick each character.

Actual password security comes from that initial 256-bit seed from `crypto.getRandomValues`. The fly is just there for morale at this point.

Motor and descending neuron spikes drive the fly's typing. The more of them fire, the more frantic it gets.

## Credits

- Connectome and cell annotations: [FlyWire](https://codex.flywire.ai/) FAFB v783 (Dorkenwald et al. 2024, Schlegel et al. 2024, Nature, CC BY 4.0)
- Model: a reimplementation of the [Shiu et al. 2024](https://github.com/philshiu/Drosophila_brain_model) leaky integrate-and-fire model (MIT) with the same parameters
- 3D fly: simplified from [Spy Fly](https://opengameart.org/content/spy-fly) by sunburn (CC BY 3.0)
- Furniture and most snacks: [Kenney](https://kenney.nl) (CC0)

## License

[MIT](LICENSE). The circuit data and 3D models keep the licenses listed under Credits.
