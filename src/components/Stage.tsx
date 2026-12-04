import { useEffect, useRef, useState, type DragEvent, type PointerEvent } from 'react';
import { FORMATS, isSquare, type BuilderState, type Redact } from '../lib/model';
import { compose, layout, screenRects, type Assets } from '../lib/render';

interface Props {
  state: BuilderState;
  assets: Assets | null;
  onFile: (index: number, file: File | undefined) => void;
  /** Phone whose redact areas are being edited, or null. */
  redacting: number | null;
  onRedacts: (index: number, redacts: Redact[]) => void;
  onRedactDone: () => void;
}

type Drag =
  | { kind: 'new'; u0: number; v0: number }
  | { kind: 'move' | 'size'; idx: number; u0: number; v0: number; orig: Redact };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
// Smallest area kept when a drag ends, as a fraction of the screenshot.
const MIN = 0.01;

// Live preview: redraws the canvas at device resolution on every state change and on resize.
export function Stage({ state, assets, onFile, redacting, onRedacts, onRedactDone }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef<() => void>(() => {});
  const drag = useRef<Drag | null>(null);
  const [draft, setDraft] = useState<Redact | null>(null);
  const f = FORMATS[state.mode];

  drawRef.current = () => {
    const cv = canvasRef.current, st = stageRef.current;
    if (!cv || !st || !assets) return;
    const dpr = window.devicePixelRatio || 1;
    const W = Math.round(st.clientWidth * dpr), H = Math.round(W * f.h / f.w);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ctx = cv.getContext('2d')!; ctx.clearRect(0, 0, W, H);
    compose(ctx, W / f.w, true, state, assets);
  };

  useEffect(() => { drawRef.current(); });

  useEffect(() => {
    const ro = new ResizeObserver(() => drawRef.current());
    if (stageRef.current) ro.observe(stageRef.current);
    // The canvas draws captions in Inter, which isn't used in the page itself, so load it explicitly.
    document.fonts?.load('400 28px Inter').then(() => drawRef.current());
    document.fonts?.ready.then(() => drawRef.current());
    return () => ro.disconnect();
  }, []);

  // Esc finishes redacting.
  useEffect(() => {
    if (redacting === null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onRedactDone(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [redacting, onRedactDone]);

  // Drop on the stage goes to the phone whose centre is nearest the cursor.
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (f.land) return onFile(0, file);
    const slots = layout(state); if (!slots.length) return;
    const r = stageRef.current!.getBoundingClientRect();
    const bx = (e.clientX - r.left) / r.width * f.w;
    const hit = slots.reduce((a, b) => (Math.abs(b.x + b.w / 2 - bx) < Math.abs(a.x + a.w / 2 - bx) ? b : a));
    onFile(hit.i, file);
  };

  // ---- redact editing ----
  const slot = redacting === null ? undefined : layout(state).find((L) => L.i === redacting);
  const geo = slot ? screenRects(slot) : null;
  const boxes = slot ? slot.p.redacts : [];

  /** Pointer position as fractions of the screenshot (may fall outside 0..1). */
  const toImage = (e: PointerEvent) => {
    const r = stageRef.current!.getBoundingClientRect(), im = geo!.img!;
    const bx = (e.clientX - r.left) / r.width * f.w, by = (e.clientY - r.top) / r.height * f.h;
    return { u: (bx - im.x) / im.w, v: (by - im.y) / im.h };
  };

  const begin = (e: PointerEvent, d: Drag) => {
    e.stopPropagation(); e.preventDefault();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = d;
  };

  const onMove = (e: PointerEvent) => {
    const d = drag.current; if (!d || redacting === null) return;
    e.stopPropagation();
    const { u, v } = toImage(e);
    if (d.kind === 'new') {
      const x = clamp(Math.min(d.u0, u), 0, 1), y = clamp(Math.min(d.v0, v), 0, 1);
      setDraft({ x, y, w: clamp(Math.max(d.u0, u), 0, 1) - x, h: clamp(Math.max(d.v0, v), 0, 1) - y });
      return;
    }
    const o = d.orig, du = u - d.u0, dv = v - d.v0;
    const next = d.kind === 'move'
      ? { ...o, x: clamp(o.x + du, 0, 1 - o.w), y: clamp(o.y + dv, 0, 1 - o.h) }
      : { ...o, w: clamp(o.w + du, MIN, 1 - o.x), h: clamp(o.h + dv, MIN, 1 - o.y) };
    onRedacts(redacting, boxes.map((b, k) => (k === d.idx ? next : b)));
  };

  const onUp = (e: PointerEvent) => {
    e.stopPropagation();
    const d = drag.current; drag.current = null;
    if (d?.kind === 'new' && draft && redacting !== null && draft.w >= MIN && draft.h >= MIN / 2) onRedacts(redacting, [...boxes, draft]);
    setDraft(null);
  };

  // Screenshot fractions → % of the visible screen area.
  const pos = (b: Redact) => {
    const im = geo!.img!, v = geo!.view;
    return {
      left: ((im.x + b.x * im.w - v.x) / v.w) * 100 + '%', top: ((im.y + b.y * im.h - v.y) / v.h) * 100 + '%',
      width: (b.w * im.w / v.w) * 100 + '%', height: (b.h * im.h / v.h) * 100 + '%',
    };
  };
  const handlers = { onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onUp };

  return (
    <main className="main">
      <div ref={stageRef} className={'stage' + (isSquare(f) ? ' stage--square' : '')} onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
        <canvas ref={canvasRef} className="stage__canvas" />
        {geo?.img && (
          <div className="redact-layer">
            <div className="redact-banner">
              Drag over text on {f.n > 1 ? slot!.p.label : 'the phone'} to blur it
              <button type="button" onClick={onRedactDone}>Done</button>
            </div>
            <div
              className="redact-view"
              style={{ left: (geo.view.x / f.w) * 100 + '%', top: (geo.view.y / f.h) * 100 + '%', width: (geo.view.w / f.w) * 100 + '%', height: (geo.view.h / f.h) * 100 + '%' }}
              onPointerDown={(e) => { const { u, v } = toImage(e); begin(e, { kind: 'new', u0: u, v0: v }); }}
              {...handlers}
            >
              {boxes.map((b, k) => (
                <div key={k} className="redact-box" style={pos(b)}
                  onPointerDown={(e) => { const { u, v } = toImage(e); begin(e, { kind: 'move', idx: k, u0: u, v0: v, orig: b }); }}
                  {...handlers}>
                  <button type="button" className="redact-box__del" title="Remove this area"
                    onPointerDown={(e) => e.stopPropagation()} onClick={() => onRedacts(redacting!, boxes.filter((_, j) => j !== k))}>×</button>
                  <span className="redact-box__size" title="Resize"
                    onPointerDown={(e) => { const { u, v } = toImage(e); begin(e, { kind: 'size', idx: k, u0: u, v0: v, orig: b }); }}
                    {...handlers} />
                </div>
              ))}
              {draft && <div className="redact-box redact-box--draft" style={pos(draft)} />}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
