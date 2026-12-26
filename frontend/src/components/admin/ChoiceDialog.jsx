import { AdminModal } from '@okjt/dashboard';

/**
 * One action with a few ways to do it (send by email or WhatsApp, export as
 * PDFs or images): one button on the bar opens the choices, each with a line
 * on what it does.
 *
 * @param {{ id, label, text, icon, onClick, hidden, disabled }[]} choices
 */
export default function ChoiceDialog({ isOpen, onClose, title, choices = [] }) {
  return (
    <AdminModal isOpen={isOpen} onClose={onClose} title={title}>
      <ul className="divide-y divide-tone-200">
        {choices.filter((c) => !c.hidden).map(({ id, label, text, icon, onClick, disabled }) => {
          const Icon = icon;
          return (
          <li key={id}>
            <button
              type="button"
              disabled={disabled}
              onClick={() => { onClose(); onClick(); }}
              className="-mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-lg px-2 py-3.5 text-left transition-colors hover:bg-contrast/5 disabled:opacity-50"
            >
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
              <span>
                <span className="block font-semibold text-ink">{label}</span>
                {text && <span className="block text-sm text-tone-500">{text}</span>}
              </span>
            </button>
          </li>
          );
        })}
      </ul>
    </AdminModal>
  );
}
