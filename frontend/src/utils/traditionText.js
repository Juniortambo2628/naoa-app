/**
 * Lines in the traditions guide (a step's points, the tips) are plain
 * strings, or `{ text, confirmed: false }` when research hasn't confirmed
 * them yet but they're kept, marked, until it does (docs/research/prompt.md).
 */
export const lineText = (line) => (typeof line === 'string' ? line : line?.text ?? '');

export const isUnconfirmed = (lineOrStage) => typeof lineOrStage === 'object' && lineOrStage?.confirmed === false;
