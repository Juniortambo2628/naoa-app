import { useEffect, useMemo, useState } from 'react';

/**
 * Picking several rows: the floating bar shows what can be done with them.
 * Rows that go away (deleted, filtered out) are let go.
 *
 *   const picks = usePicks(rows, (chosen, ids) => ({ label: …, actions: [ … ] }));
 *   <Page selection={picks.selection} …>  <PickRow picked={picks.has(row.id)} onPick={() => picks.toggle(row.id)} … />
 */
export default function usePicks(rows, describe) {
  const [ids, setIds] = useState([]);
  const chosen = useMemo(() => rows.filter((r) => ids.includes(r.id)), [rows, ids]);
  useEffect(() => { if (chosen.length !== ids.length) setIds(chosen.map((r) => r.id)); }, [chosen, ids]);
  const clear = () => setIds([]);
  return {
    ids,
    chosen,
    clear,
    set: setIds,
    has: (id) => ids.includes(id),
    toggle: (id) => setIds((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id])),
    selection: chosen.length ? { onClear: clear, ...describe(chosen, chosen.map((r) => r.id)) } : null,
  };
}
