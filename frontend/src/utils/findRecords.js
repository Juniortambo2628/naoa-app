import { Calendar, Gift, ListTodo, Music, Users, UsersRound, Wallet } from 'lucide-react';
import api from '../services/api';

const at = (page, params) => `/admin/dashboard/${page}?${new URLSearchParams(params)}`;
const niceDate = (ymd) => ymd && new Date(`${ymd}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Each kind of record the server's search gives: its group, the page it opens (see useAddressSearch) and its second line. */
const KINDS = {
  guest: { group: 'Guests', icon: Users, to: (r) => at('guests', { status: 'all', q: r.title }), text: (r) => [r.text] },
  task: { group: 'Tasks', icon: ListTodo, to: (r) => at('tasks', { view: r.done ? 'done' : 'open', q: r.title }), text: (r) => [r.done ? 'Done' : r.date && `Due ${niceDate(r.date)}`] },
  budget: { group: 'Budget lines', icon: Wallet, to: (r) => at('budget', { view: 'items', q: r.title }), text: (r) => [r.text] },
  event: { group: 'Events', icon: Calendar, to: (r) => at('schedule', { q: r.title }), text: (r) => [niceDate(r.date), r.text] },
  programme: { group: 'Programme', icon: Calendar, to: (r) => at('schedule', { q: r.title }), text: (r) => [r.text] },
  gift: { group: 'Gifts', icon: Gift, to: (r) => at('gifts', { q: r.title }), text: () => [] },
  team: { group: 'Wedding team', icon: UsersRound, to: (r) => at('team', { q: r.title }), text: (r) => [r.text] },
  song: { group: 'Song requests', icon: Music, to: (r) => at('songs', { q: r.title }), text: (r) => [r.text] },
};

/** The header search's records, of the wedding that is open. The server gives only what you may see. */
export async function findRecords(q, { signal } = {}) {
  const { data } = await api.get('/search', { params: { q }, signal });
  return data.map((r) => {
    const { group, icon, to, text } = KINDS[r.type];
    return { to: to(r), title: r.title, text: text(r).filter(Boolean).join(' · ') || undefined, group, icon };
  });
}
