import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ToggleButton } from '@okjt/dashboard';

/*
 * The designer panel's few building blocks, so every tool looks the same:
 * a titled section, and one row each for a slider, a colour and a switch.
 * Theme names only: the panel is dark on the light dashboard and white on the
 * dark one.
 */

export function Section({ title, hint, children }) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        {hint && <p className="mt-0.5 text-xs text-tone-500">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export function SliderField({ label, value, unit = 'px', onChange, min = 0, max = 100, step = 1 }) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between gap-2 text-xs text-tone-600">
        <label htmlFor={id}>{label}</label>
        <span className="tabular-nums">{value}{unit}</span>
      </div>
      <input
        id={id} type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="block w-full h-1.5 rounded-full bg-contrast/20 appearance-none cursor-pointer accent-accent"
      />
    </div>
  );
}

export function ColorField({ label, value, onChange, disabled = false }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-3 text-xs text-tone-600">
      <label htmlFor={id}>{label}</label>
      <span className="flex items-center gap-2">
        <span className="font-mono">{value}</span>
        <input
          id={id} type="color" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}
          className="h-7 w-7 shrink-0 cursor-pointer appearance-none overflow-hidden rounded-full border border-contrast/20 bg-transparent p-0 disabled:opacity-40 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-0 [&::-moz-color-swatch]:border-0"
        />
      </span>
    </div>
  );
}

export function SwitchField({ label, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span aria-hidden="true" className="text-xs text-tone-600">{label}</span>
      {/* The kit's switch doesn't say its state to a screen reader yet, so its name does. */}
      <ToggleButton enabled={!!checked} onToggle={() => onChange(!checked)} label={`${label}: ${checked ? 'On' : 'Off'}`} />
    </div>
  );
}

/** Tools few people need, folded away until asked for. */
export function MoreTools({ label = 'More', children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-3">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between py-1 text-xs font-semibold text-accent">
        {label}
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && children}
    </div>
  );
}

export function Swatches({ label, colors, value, onChange }) {
  const current = (value || '').toUpperCase();
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {colors.map(({ hex, name }) => {
        const on = current === hex.toUpperCase();
        return (
          <button
            key={hex} type="button" title={name || hex} aria-label={name || hex} aria-pressed={on} onClick={() => onChange(hex)}
            className={`h-7 w-7 rounded-full border border-contrast/20 transition-transform hover:scale-110 ${on ? 'outline outline-2 outline-offset-2 outline-accent' : ''}`}
            style={{ backgroundColor: hex }}
          />
        );
      })}
    </div>
  );
}
