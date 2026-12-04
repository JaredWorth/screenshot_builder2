// Frame artwork is 689×1366; the screen rect and point scale are measured from it.
export const FW = 689, FH = 1366;
export const SCR = { x: 43, y: 29, w: 604, h: 1308 };
export const PT = 604 / 390;
export const BAR_H = 47 * PT;

export const WEBP_QUALITY = 0.88;
export const DEFAULT_TIME = '9:41';

export type RGB = [number, number, number];
export type BarMode = 'auto' | 'dark' | 'light';
export type Mode = '1' | '2' | '3' | 'land';

// Each format fixes the phone count and a logical board; layout is authored on the board and scaled to the output.
export interface Format { n: number; land: boolean; w: number; h: number; label: string }
export const FORMATS: Record<Mode, Format> = {
  '1': { n: 1, land: false, w: 1080, h: 1080, label: '1 phone • Portrait • 1:1' },
  '2': { n: 2, land: false, w: 1080, h: 1080, label: '2 phones • Portrait • 1:1' },
  '3': { n: 3, land: false, w: 1920, h: 1080, label: '3 phones • Portrait • 16:9' },
  land: { n: 1, land: true, w: 1920, h: 1080, label: '1 phone • Horizontal • 16:9' },
};
export const MODES = Object.keys(FORMATS) as Mode[];

export const isSquare = (f: Format) => f.w === f.h;
// 1:1 exports 960 wide (1440 at @1.5x); 16:9 exports 992 wide (1504).
export function exportSize(f: Format, retina: boolean) {
  const w = isSquare(f) ? (retina ? 1440 : 960) : (retina ? 1504 : 992);
  return { w, h: Math.round(w * f.h / f.w) };
}
// @1.5x defaults on for the 16:9 formats.
export const defaultRetina = (m: Mode) => !isSquare(FORMATS[m]);

/** A redacted area as fractions (0..1) of the screenshot's own width and height, so it follows zoom and Y position. */
export interface Redact { x: number; y: number; w: number; h: number }

export interface Phone {
  img: HTMLImageElement | null;
  name: string;
  thumb: string;
  statusBar: boolean;
  barMode: BarMode;
  homeInd: boolean;
  zoom: number;
  pos: number;
  top: RGB;
  bot: RGB;
  label: string;
  /** Status bar time for this phone. */
  time: string;
  /** Caption drawn under the phone; dark grey for light backgrounds, light grey for dark ones. */
  caption: boolean;
  captionText: string;
  captionDark: boolean;
  /** Areas blurred out of the screenshot (names, emails) before it is drawn. */
  redacts: Redact[];
}

export interface BuilderState {
  phones: Phone[];
  size: number;
  gap: number;
  retina: boolean;
  mode: Mode;
  lsize: number;
}

export const blankPhone = (i: number): Phone => ({
  img: null, name: '', thumb: '', statusBar: false, barMode: 'auto', homeInd: false,
  zoom: 100, pos: 0, top: [0, 0, 0], bot: [255, 255, 255], label: 'Phone ' + (i + 1), time: DEFAULT_TIME,
  caption: false, captionText: 'Caption', captionDark: true, redacts: [],
});

export const initialState = (): BuilderState => ({
  phones: [0, 1, 2].map(blankPhone), size: 92, gap: 56, retina: defaultRetina('1'), mode: '1', lsize: 86,
});

// Y position is a percentage of screen height; the range grows so tall or zoomed screenshots can reach their bottom edge.
export function posRange(p: Phone, land: boolean) {
  if (!p.img) return { min: -20, max: 20 };
  const barH = p.statusBar && !land ? BAR_H : 0;
  const W = land ? SCR.h : SCR.w, H = land ? SCR.w : SCR.h;
  const dh = W * p.zoom / 100 * p.img.naturalHeight / p.img.naturalWidth;
  const over = Math.max(0, dh - (H - barH));
  return { min: -Math.ceil(over / H * 100) - 10, max: 15 };
}

export function posLabel(p: Phone, land: boolean) {
  return (p.pos > 0 ? '+' : '') + Math.round(p.pos * (land ? SCR.w : SCR.h) / PT / 100) + 'pt';
}
