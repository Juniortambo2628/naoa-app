import { useMemo } from 'react';
import { Check } from 'lucide-react';
import InvitationCanvas from '../InvitationCanvas';
import { INVITATION_TEMPLATES, applyTemplate } from '../../../utils/invitationLooks';
import { canvasSize } from '../../../utils/invitationItems';
import { Section } from './PanelParts';

const THUMB = 92;

/** The three templates, each shown with the couple's own words. */
export default function TemplatesPanel({ design, templateOptions, cardInfo, guest, onApply }) {
  const { orientation, content, editorLang, items } = design;
  const size = canvasSize(orientation);
  const scale = THUMB / Math.max(size.width, size.height * 0.8);
  const previews = useMemo(() => INVITATION_TEMPLATES.map((template) => {
    const { page, accentColor } = applyTemplate({ content, items }, template.id, { orientation, ...templateOptions });
    return { template, design: { ...page, accentColor, orientation, editorLang } };
  }), [content, items, orientation, editorLang, templateOptions]);

  return (
    <Section title="Templates" hint="Your words and pictures stay. Undo brings the old look back.">
      <ul className="space-y-2">
        {previews.map(({ template, design: preview }) => {
          const on = design.template === template.id;
          return (
            <li key={template.id}>
              <button
                type="button" aria-pressed={on} onClick={() => onApply(template.id)}
                className={`flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${on ? 'bg-contrast/10' : 'hover:bg-contrast/5'}`}
              >
                <span className="stay-light block shrink-0 overflow-hidden rounded-md" style={{ width: size.width * scale, height: size.height * scale }} aria-hidden="true">
                  <span className="block" style={{ width: size.width, height: size.height, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
                    <InvitationCanvas design={preview} mode="preview" isExport guest={guest} weddingSettings={cardInfo} />
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                    {template.name}
                    {on && <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />}
                  </span>
                  <span className="mt-0.5 block text-xs text-tone-500">{template.description}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
