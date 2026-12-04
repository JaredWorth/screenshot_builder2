import type { Redact, RGB } from './model';

type Source = HTMLImageElement | HTMLCanvasElement;

export function lum(c: RGB) { return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; }
export function rgb(c: RGB) { return `rgb(${c[0]},${c[1]},${c[2]})`; }

// Average colour of a thin strip at the top or bottom edge, used for bar colour and screen fill.
export function sample(img: HTMLImageElement, fromTop: boolean): RGB {
  const c = document.createElement('canvas'); c.width = 40; c.height = 40;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  const sh = Math.max(1, Math.round(img.naturalHeight * 0.015));
  x.drawImage(img, 0, fromTop ? 0 : img.naturalHeight - sh, img.naturalWidth, sh, 0, 0, 40, 40);
  const d = x.getImageData(0, 0, 40, 40).data; let r = 0, g = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
  const n = d.length / 4; return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
}

// Downscale in halving steps; a single large jump is what made exports blurry.
const rsCache = new WeakMap<Source, Record<string, HTMLCanvasElement>>();
export function resample(img: Source, tw: number, th: number): Source {
  tw = Math.max(1, Math.round(tw)); th = Math.max(1, Math.round(th));
  let w = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  let h = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  if (tw >= w) return img;
  const key = tw + 'x' + th; let m = rsCache.get(img);
  if (!m) { m = {}; rsCache.set(img, m); }
  if (m[key]) return m[key];
  let src: Source = img;
  while (w / 2 >= tw * 1.0001) {
    const nw = Math.round(w / 2), nh = Math.round(h / 2);
    const c = document.createElement('canvas'); c.width = nw; c.height = nh;
    const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, nw, nh);
    src = c; w = nw; h = nh;
  }
  const c = document.createElement('canvas'); c.width = tw; c.height = th;
  const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, tw, th);
  m[key] = c; return c;
}

// Light unsharp pass on the screen area, export only.
export function sharpen(ctx: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, amt: number) {
  x0 = Math.floor(x0); y0 = Math.floor(y0); w = Math.ceil(w); h = Math.ceil(h);
  const id = ctx.getImageData(x0, y0, w, h), s = id.data, o = new Uint8ClampedArray(s);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = (y * w + x) * 4;
    for (let c = 0; c < 3; c++) {
      o[i + c] = s[i + c] * (1 + 4 * amt) - amt * (s[i + c - 4] + s[i + c + 4] + s[i + c - w * 4] + s[i + c + w * 4]);
    }
  }
  id.data.set(o); ctx.putImageData(id, x0, y0);
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src;
  });
}

// Redact blur: a near-Gaussian blur (three box passes) strong enough that letters can't be read but
// the words' shapes still show, so it reads as blurred text rather than a blank patch. The radius
// follows the line height: the box's height, capped at 8% of the screenshot width so a box drawn
// over several lines isn't blurred flat. Baked into a copy of the screenshot, so the preview and
// the export only ever see the redacted pixels.
const BLUR = 0.18;

/** One horizontal or vertical box-blur pass of radius r over RGB, in place. */
function boxPass(d: Uint8ClampedArray, w: number, h: number, r: number, horiz: boolean) {
  const len = horiz ? w : h, lines = horiz ? h : w, step = horiz ? 4 : w * 4, buf = new Float32Array(len * 3);
  for (let l = 0; l < lines; l++) {
    const base = horiz ? l * w * 4 : l * 4;
    for (let c = 0; c < 3; c++) {
      let sum = 0;
      const at = (k: number) => d[base + Math.min(len - 1, Math.max(0, k)) * step + c];
      for (let k = -r; k <= r; k++) sum += at(k);
      for (let k = 0; k < len; k++) { buf[k * 3 + c] = sum / (2 * r + 1); sum += at(k + r + 1) - at(k - r); }
    }
    for (let k = 0; k < len; k++) for (let c = 0; c < 3; c++) d[base + k * step + c] = buf[k * 3 + c];
  }
}

const redactCache = new WeakMap<HTMLImageElement, { key: string; out: HTMLCanvasElement }>();
export function redacted(img: HTMLImageElement, boxes: Redact[]): Source {
  if (!boxes.length) return img;
  const key = JSON.stringify(boxes), hit = redactCache.get(img);
  if (hit && hit.key === key) return hit.out;
  const W = img.naturalWidth, H = img.naturalHeight;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const x = out.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0);
  for (const b of boxes) {
    const x0 = Math.max(0, Math.floor(b.x * W)), y0 = Math.max(0, Math.floor(b.y * H));
    const bw = Math.min(W, Math.ceil((b.x + b.w) * W)) - x0, bh = Math.min(H, Math.ceil((b.y + b.h) * H)) - y0;
    if (bw < 2 || bh < 2) continue;
    // Blur a padded copy so the edges blend with what's around them, then write back only the box.
    const r = Math.max(2, Math.round(BLUR * Math.min(bh, 0.08 * W))), pad = 3 * r;
    const px = Math.max(0, x0 - pad), py = Math.max(0, y0 - pad);
    const pw = Math.min(W, x0 + bw + pad) - px, ph = Math.min(H, y0 + bh + pad) - py;
    const id = x.getImageData(px, py, pw, ph);
    for (let k = 0; k < 3; k++) { boxPass(id.data, pw, ph, r, true); boxPass(id.data, pw, ph, r, false); }
    x.putImageData(id, px, py, x0 - px, y0 - py, bw, bh);
  }
  redactCache.set(img, { key, out });
  return out;
}
