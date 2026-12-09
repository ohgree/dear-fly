const FONT_WAIT_MS = 2500;
const FONTS = [
  '900 expanded 1em Archivo',
  '1em "Black Han Sans"',
  '600 1em "IBM Plex Mono"',
  '600 1em "IBM Plex Sans KR"',
];

export const fontsSettled = (text: string) =>
  Promise.race([
    Promise.allSettled(FONTS.map((font) => document.fonts.load(font, text))),
    new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS)),
  ]);
