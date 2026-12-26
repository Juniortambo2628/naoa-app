import { languageByCode } from '../../config/languages';

/** Which language the rolling words are in and what they mean, linked to the source. */
export function PhraseCaption({ item, paused, onToggle }) {
  const language = languageByCode(item.code);
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/30 bg-white/10 p-1 text-xs text-white/90 backdrop-blur-md sm:text-sm">
      <a href={item.source} target="_blank" rel="noopener noreferrer" className="rounded-full px-3 py-1 transition-colors hover:bg-white/15">
        <span className="font-semibold">{language?.native || item.code}</span>
        <span aria-hidden="true"> · </span>
        <span>“{item.meaning}”</span>
      </a>
      {onToggle && (
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={paused}
        className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-white/70 transition-colors hover:bg-white/15 hover:text-white"
      >
        {paused ? 'Play' : 'Pause'}
      </button>
      )}
    </span>
  );
}
