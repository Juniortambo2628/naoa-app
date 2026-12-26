import { TRADITIONS } from '../config/traditions';

/** Lower case without accents, so "kumenya muucii" finds "Kumenya mũciĩ". */
export const fold = (text) => String(text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * Communities matching what someone typed: by name, people or region first,
 * then by one of their ceremonies (`stage` names the ceremony that matched).
 * An empty query lists every community.
 */
export function searchTraditions(query, traditions = TRADITIONS) {
  const q = fold(query);
  if (!q) return traditions.map((tradition) => ({ tradition, stage: null }));

  const byName = [];
  const byStage = [];
  for (const tradition of traditions) {
    const names = [tradition.name, tradition.people, tradition.region].map(fold);
    if (names.some((name) => name.includes(q))) {
      byName.push({ tradition, stage: null, starts: names.some((name) => name.startsWith(q)) });
      continue;
    }
    const stage = tradition.stages.find((s) => fold(s.name).includes(q) || fold(s.meaning).includes(q));
    if (stage) byStage.push({ tradition, stage });
  }
  byName.sort((a, b) => Number(b.starts) - Number(a.starts));
  return [...byName.map(({ tradition }) => ({ tradition, stage: null })), ...byStage];
}

/** The ceremonies the planning wizard turns into events. */
export const plannableStages = (tradition) => tradition.stages.filter((stage) => stage.event);
