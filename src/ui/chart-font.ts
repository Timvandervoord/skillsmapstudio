import type { MeasureText, TextFont } from '../core/chart-layout';

/** Not the font of the app, because an image cannot bring that along. */
export const chartFontFamily = 'Arial, Helvetica, sans-serif';

export function getFontWeight({ isBold }: TextFont): 700 | 400 {
  return isBold ? 700 : 400;
}

let context: CanvasRenderingContext2D | null | undefined;

/** Measures with the same font as the chart, which is part of the system and so always loaded. */
export const measureChartText: MeasureText = (text, font) => {
  context ??= document.createElement('canvas').getContext('2d');
  // A wide guess, so that texts still fit in a browser without a canvas.
  if (!context) return text.length * font.size * 0.7;
  context.font = `${getFontWeight(font)} ${font.size}px ${chartFontFamily}`;
  return context.measureText(text).width;
};
