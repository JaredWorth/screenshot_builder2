import { useState, type DragEvent } from 'react';
import { posLabel, posRange, type BarMode, type Phone } from '../lib/model';

const BAR_MODES: [BarMode, string][] = [['auto', 'Match'], ['dark', 'Dark'], ['light', 'Light']];
const CAPTION_MODES: [boolean, string][] = [[true, 'Dark'], [false, 'Light']];

interface Props {
  phone: Phone;
  land: boolean;
  /** Only one phone in the format, so the card is just "Phone". */
  single: boolean;
  onChange: (patch: Partial<Phone>) => void;
  onFile: (file: File | undefined) => void;
  /** This phone's redact areas are being edited on the stage. */
  redacting: boolean;
  onRedacting: (on: boolean) => void;
}

// The format sets how many phones there are, so cards have no show/hide toggle.
export function PhoneCard({ phone: p, land, single, onChange, onFile, redacting, onRedacting }: Props) {
  const [over, setOver] = useState(false);
  const range = posRange(p, land);
  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); onFile(e.dataTransfer.files[0]); };

  return (
    <div className="card">
      <div className="card-head">
        <span className="eyebrow">{single ? 'Phone' : p.label}</span>
      </div>
      <div className="card-body">
        <label
          className={'drop' + (over ? ' drop--over' : '')}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
        >
          <input className="drop__input" type="file" accept="image/*" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
          {p.img && <div className="drop__thumb" style={{ backgroundImage: `url("${p.thumb}")` }} />}
          <span className="drop__text">
            <span className="drop__cta">{p.img ? 'Replace screenshot' : 'Upload screenshot'}</span>
            <span className="drop__info">{p.img ? `${p.name} • ${p.img.naturalWidth}×${p.img.naturalHeight}` : 'PNG or JPG, or drag it here'}</span>
          </span>
        </label>
        {!land && (
          <label className="check check--top">
            <input type="checkbox" checked={p.statusBar} onChange={(e) => onChange({ statusBar: e.target.checked })} />
            <span className="check__text"><span>Add status bar</span><span className="hint">For screenshots cropped without the time / battery row</span></span>
          </label>
        )}
        {!land && p.statusBar && (
          <div className="bar-modes">
            <span className="hint">Bar colour</span>
            <div className="segmented">
              {BAR_MODES.map(([k, label]) => (
                <button key={k} type="button" className={'segmented__btn' + (p.barMode === k ? ' segmented__btn--on' : '')} onClick={() => onChange({ barMode: k })}>{label}</button>
              ))}
            </div>
            <label className="field">
              <span>Time</span>
              <input className="field__input" type="text" value={p.time} placeholder="9:41" onChange={(e) => onChange({ time: e.target.value })} />
            </label>
          </div>
        )}
        <label className="check">
          <input type="checkbox" checked={p.homeInd} onChange={(e) => onChange({ homeInd: e.target.checked })} />
          <span>Add home indicator</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={p.caption} onChange={(e) => onChange({ caption: e.target.checked })} />
          <span>Add caption</span>
        </label>
        {p.caption && (
          <div className="caption-opts">
            <input className="caption-opts__input" type="text" value={p.captionText} placeholder="Caption text" onChange={(e) => onChange({ captionText: e.target.value })} />
            <div className="segmented segmented--two">
              {CAPTION_MODES.map(([dark, label]) => (
                <button key={label} type="button" className={'segmented__btn' + (p.captionDark === dark ? ' segmented__btn--on' : '')} onClick={() => onChange({ captionDark: dark })}>{label}</button>
              ))}
            </div>
            <span className="hint">Text colour — Light shows on dark backgrounds</span>
          </div>
        )}
        {p.img && (
          <div className="sliders">
            <label className="slider slider--small">
              <span className="slider__head"><span>Zoom</span><span className="slider__value mono">{p.zoom}%</span></span>
              <input type="range" min={100} max={160} step={1} value={p.zoom} onChange={(e) => onChange({ zoom: +e.target.value })} />
            </label>
            <label className="slider slider--small">
              <span className="slider__head"><span>Y position</span><span className="slider__value mono">{posLabel(p, land)}</span></span>
              <input type="range" min={range.min} max={range.max} step={0.5} value={p.pos} onChange={(e) => onChange({ pos: +e.target.value })} />
            </label>
          </div>
        )}
        {p.img && (
          <div className="redact">
            <div className="redact__row">
              <button type="button" className={'redact__btn' + (redacting ? ' redact__btn--on' : '')} onClick={() => onRedacting(!redacting)}>
                {redacting ? 'Done redacting' : 'Redact areas'}
              </button>
              {p.redacts.length > 0 && (
                <>
                  <span className="redact__count mono">{p.redacts.length} {p.redacts.length === 1 ? 'area' : 'areas'}</span>
                  <button type="button" className="redact__clear" onClick={() => onChange({ redacts: [] })}>Clear all</button>
                </>
              )}
            </div>
            <span className="hint">{redacting ? 'Drag over a name or email on the phone to blur it. Drag a box to move it, its corner to resize, × to remove.' : 'Blur names, emails or other personal details in the screenshot.'}</span>
          </div>
        )}
      </div>
    </div>
  );
}
