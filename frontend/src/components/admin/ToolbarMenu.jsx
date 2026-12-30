import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Button, useDismiss } from '@okjt/ui';

const ITEMS = '[role^="menuitem"]:not(:disabled)';

/**
 * A group of related tools behind one button of the floating bar. The menu
 * opens above the bar, inside the screen, and works with the arrow keys.
 * `children` is what's in it, given a function that closes the menu.
 */
export default function ToolbarMenu({ icon, label, title, compact = false, disabled = false, children }) {
  const [open, setOpen] = useState(false);
  const [shift, setShift] = useState(0);
  const ref = useRef(null);
  const menuRef = useRef(null);
  // What a screen reader hears has to include the words on the button.
  const name = title.includes(label) ? title : `${title}: ${label}`;
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  useLayoutEffect(() => {
    if (!open || !menuRef.current) return;
    const { left, right } = menuRef.current.getBoundingClientRect();
    const room = document.documentElement.clientWidth - 8;
    setShift((s) => (left - s < 8 ? 8 - (left - s) : right - s > room ? room - (right - s) : 0));
    menuRef.current.querySelector(ITEMS)?.focus({ preventScroll: true });
  }, [open]);

  const onKeyDown = (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    const items = [...menuRef.current.querySelectorAll(ITEMS)];
    items[(items.indexOf(document.activeElement) + step + items.length) % items.length]?.focus();
  };

  return (
    <div className="relative" ref={ref}>
      <Button icon={icon} disabled={disabled} onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open} aria-label={name} title={title}>
        <span className={compact ? 'hidden 2xl:inline' : 'hidden sm:inline'}>{label}</span>
        <ChevronDown className={`hidden transition-transform sm:block ${open ? '' : 'rotate-180'}`} aria-hidden="true" />
      </Button>
      {open && (
        <div
          ref={menuRef} role="menu" aria-label={title} onKeyDown={onKeyDown}
          style={{ transform: `translateX(calc(-50% + ${shift}px))` }}
          className="absolute bottom-full left-1/2 mb-3 max-h-[60vh] w-56 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-2xl border border-tone-100 bg-solid py-1.5"
        >
          {children(close)}
        </div>
      )}
    </div>
  );
}

export const MenuHeading = ({ children }) => <p className="px-3 pb-1 pt-2 text-xs font-semibold text-tone-500">{children}</p>;

/** One choice. `checked` (true or false) makes it a switch, `radio` one of several. */
export function MenuItem({ icon: Icon, checked, radio = false, children, ...props }) {
  const toggles = checked !== undefined;
  return (
    <button
      type="button"
      role={toggles ? (radio ? 'menuitemradio' : 'menuitemcheckbox') : 'menuitem'}
      aria-checked={toggles ? !!checked : undefined}
      className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-tone-700 outline-none hover:bg-contrast/5 focus-visible:bg-contrast/5 disabled:opacity-50"
      {...props}
    >
      {Icon && <Icon className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {checked && <Check className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />}
    </button>
  );
}
