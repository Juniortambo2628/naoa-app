import { useState } from 'react';
import { Search, Sparkles } from 'lucide-react';
import { LANGUAGE_GROUPS, LANGUAGES, canAutoTranslate } from '../../config/languages';
import { labelCase } from '@okjt/ui';

/**
 * Choose the languages a wedding's site is offered in. English is always on
 * (everything is written in it first); languages Google can translate are
 * marked, the rest are written by hand in the CMS.
 */
export default function SiteLanguagesPicker({ value, onChange }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const matches = (lang) => !q || `${lang.name} ${lang.native} ${lang.code}`.toLowerCase().includes(q);
  const toggle = (code) => onChange(value.includes(code) ? value.filter((c) => c !== code) : [...value, code]);

  return (
    <div className="space-y-5">
      <div className="text-sm text-tone-500">
        {value.length} {value.length === 1 ? 'language' : 'languages'} on your site. Guests pick one from the menu; your words come from the CMS in each.
        <span className="ml-1 inline-flex items-center gap-1 text-accent-dark"><Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> = auto-translated.</span>
      </div>

      <label className="relative block">
        <span className="sr-only">Search languages</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-tone-400" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search, e.g. Kikuyu or Ekegusii"
          className="w-full rounded-xl border border-tone-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
        />
      </label>

      {LANGUAGE_GROUPS.map((group) => {
        const langs = LANGUAGES.filter((l) => l.group === group.id && matches(l));
        if (!langs.length) return null;
        return (
          <fieldset key={group.id}>
            <legend className="mb-2 text-[11px] font-bold text-tone-400">{labelCase(group.label)}</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {langs.map((lang) => {
                const locked = lang.code === 'en';
                const checked = locked || value.includes(lang.code);
                return (
                  <label
                    key={lang.code}
                    className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors ${checked ? 'border-accent/40 bg-paper-warm' : 'border-tone-100 bg-surface hover:border-tone-200'} ${locked ? 'cursor-default' : 'cursor-pointer'}`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={locked}
                      onChange={() => toggle(lang.code)}
                      className="h-4 w-4 rounded border-tone-300 text-accent focus:ring-accent"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-tone-700">{lang.native}</span>
                      {lang.native !== lang.name && <span className="block truncate text-xs text-tone-400">{lang.name}</span>}
                    </span>
                    {canAutoTranslate(lang.code) && <Sparkles className="h-3.5 w-3.5 shrink-0 text-accent-dark" aria-label="Auto-translated" />}
                    {locked && <span className="text-[11px] text-tone-400">Always on</span>}
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
}
