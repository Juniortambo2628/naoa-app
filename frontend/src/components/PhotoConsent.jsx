import { useTranslation } from 'react-i18next';

/**
 * What a guest confirms before sharing a photo (plan §4.10): whether it shows
 * children, whose photos wait for the couple, and that everyone in it is
 * happy for it to be shared. `value` is { children: true | false | null, agree }.
 */
export default function PhotoConsent({ value, onChange, disabled }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4 text-left text-sm text-stone-700">
      <fieldset disabled={disabled}>
        <legend className="input-label">{t('gallery.rules.children')}</legend>
        <div className="flex gap-6">
          {[[true, 'yes'], [false, 'no']].map(([children, label]) => (
            <label key={label} className="flex min-h-8 cursor-pointer items-center gap-2">
              <input type="radio" name="shows-children" className="h-5 w-5 accent-[#A67B5B]" checked={value.children === children} onChange={() => onChange({ ...value, children })} />
              {t(`gallery.rules.${label}`)}
            </label>
          ))}
        </div>
        {value.children && <p className="mt-1 text-stone-600">{t('gallery.rules.children_wait')}</p>}
      </fieldset>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" disabled={disabled} className="mt-0.5 h-5 w-5 shrink-0 accent-[#A67B5B]" checked={value.agree} onChange={(e) => onChange({ ...value, agree: e.target.checked })} />
        <span>{t('gallery.rules.agree')}</span>
      </label>
      <p className="text-stone-600">{t('gallery.rules.keep')}</p>
    </div>
  );
}
