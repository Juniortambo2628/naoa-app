import { TRADITIONS } from './traditions.js';
import { languageByCode } from './languages.js';

/**
 * What the backend keeps of the traditions (backend/resources/traditions.json):
 * each community's stages with their keys and event suggestions, so it can
 * check the keys a wedding's events and contributions point at.
 */
export function traditionsForBackend() {
  return TRADITIONS.map(({ slug, name, language, depth, stages }) => ({
    slug,
    name,
    language,
    depth,
    stages: stages.map(({ key, name: stageName, meaning, event }) => ({ key, name: stageName, meaning, event: event || null })),
  }));
}

export const exportedTraditionsJson = () => `${JSON.stringify(traditionsForBackend(), null, 2)}\n`;

/** The caption under a community's photo on its guide page. */
export const photoCaption = (name) => `${/^[AEIOU]/.test(name) ? 'An' : 'A'} ${name} marriage ceremony, with both families gathered`;

/**
 * docs/research/current-entries.md: every community's entry as the site has
 * it, with the other text the site shows about it, for researchers to check
 * (attached to each research batch; see docs/research/cowork-handoff.md).
 */
export function researchEntriesMarkdown() {
  const sections = TRADITIONS.map((t) => {
    const language = languageByCode(t.language);
    return [
      `## ${t.name} (${t.people})`,
      '',
      `- Slug: \`${t.slug}\` · region: ${t.region} · depth: ${t.depth}`,
      `- Language: ${language ? `${language.name} / ${language.native}` : 'none set'} (\`${t.language ?? ''}\`)`,
      `- Index summary: “${t.summary}”`,
      `- Photo caption: “${photoCaption(t.name)}”`,
      '',
      '```json',
      JSON.stringify(t, null, 2),
      '```',
    ].join('\n');
  });
  return [
    '# Current traditions entries',
    '',
    'Generated from `frontend/src/config/traditions.js` by `npm run traditions:export` — do not edit by hand.',
    'Attach this file to every research batch: for each community it gives the entry to review and the other text the site shows about it.',
    '',
    `${TRADITIONS.length} communities: ${TRADITIONS.map((t) => t.name).join(', ')}.`,
    '',
    ...sections.flatMap((section) => [section, '']),
  ].join('\n');
}
