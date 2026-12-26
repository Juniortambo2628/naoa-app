import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Bell, CalendarClock, CheckCircle2, Circle, ListTodo, Pencil, Plus, Save, Sparkles, Trash2, User } from 'lucide-react';
import { useTasks } from '../../hooks/useApiHooks';
import { useAddressView } from '../../hooks/useAddressSearch';
import { taskService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Badge, Button, labelCase } from '@okjt/ui';
import { AdminPageHero, AdminSummaryCards, AdminModal, EmptyState, QueryError, AdminInput, AdminSelect, AdminTextarea, useAdminAction, useRowSelection, useSearch } from '@okjt/dashboard';
import Page, { Block, PickRow } from '../../components/admin/Page';
import useRole from '../../hooks/useRole';
import SuggestionCards from '../../components/admin/plan/SuggestionCards';
import { TASK_CATEGORIES, REMINDER_PRESETS, bucketFor, reminderAt, reminderPresetFor } from '../../config/tasks';

const VIEWS = [
  { id: 'open', label: 'To do', icon: ListTodo, description: 'Everything still open, soonest first' },
  { id: 'mine', label: 'Mine', icon: User, description: 'Assigned to you' },
  { id: 'done', label: 'Done', icon: CheckCircle2, description: 'Ticked off' },
];

const BUCKETS = [
  { id: 'overdue', label: 'Overdue', tone: 'text-red-600' },
  { id: 'week', label: 'This week', tone: 'text-ink' },
  { id: 'month', label: 'Within a month', tone: 'text-tone-700' },
  { id: 'later', label: 'Later', tone: 'text-tone-700' },
  { id: 'undated', label: 'No date yet', tone: 'text-tone-500' },
];

/** The wedding's to-do list: tasks with due dates, who they're for, and reminders. */
export default function AdminTasks() {
  const { data, isLoading, isError, error, refetch } = useTasks();
  const { user } = useAuth();
  const { searchQuery } = useSearch();
  const [view, setView] = useState('open');
  useAddressView(['open', 'done'], setView);
  const [editing, setEditing] = useState(null); // null | 'new' | task

  const invalidate = [['tasks']];
  const toggle = useAdminAction((id) => taskService.toggle(id), { invalidate });
  const remove = useAdminAction((id) => taskService.delete(id), { confirm: 'Delete this task?', success: 'Task deleted', invalidate });
  const save = useAdminAction((id, values) => (id ? taskService.update(id, values) : taskService.create(values)), {
    key: () => 'save', success: 'Task saved', error: 'Could not save the task.', invalidate, rethrow: true,
  });
  const suggest = useAdminAction(() => taskService.addSuggested(), {
    key: () => 'suggest', success: (res) => (res?.data?.added ? `Added ${res.data.added} suggested tasks` : 'You already have every suggested task'), invalidate,
  });

  const tasks = useMemo(() => data?.tasks ?? [], [data]);
  const q = (searchQuery || '').trim().toLowerCase();
  const shown = useMemo(() => tasks.filter((t) => {
    if (view === 'done' ? !t.completed_at : t.completed_at) return false;
    if (view === 'mine' && t.assigned_to !== user?.id) return false;
    return !q || `${t.title} ${t.notes || ''}`.toLowerCase().includes(q);
  }), [tasks, view, user, q]);

  const pick = useRowSelection(shown, (task) => ({
    label: task.title,
    actions: [
      { id: 'edit-task', label: 'Edit', icon: Pencil, variant: 'secondary', onClick: () => setEditing(task) },
      { id: 'delete-task', label: 'Delete', icon: Trash2, variant: 'danger', action: remove, args: [task.id] },
    ],
  }));

  if (isLoading) return <EmptyState loading />;
  if (isError && !data) return <div className="pt-8"><QueryError what="your to-do list" error={error} onRetry={refetch} /></div>;

  const open = tasks.filter((t) => !t.completed_at);
  const count = (bucket) => open.filter((t) => bucketFor(t.due_date) === bucket).length;
  const cards = [
    { label: 'To do', value: open.length, icon: ListTodo, color: '#A67B5B', onClick: () => setView('open'), active: view === 'open' },
    { label: 'Due this week', value: count('week'), icon: CalendarClock, color: '#D4A59A' },
    { label: 'Overdue', value: count('overdue'), icon: AlertTriangle, color: count('overdue') ? '#DC2626' : '#8B9A7D' },
    { label: 'Done', value: tasks.length - open.length, icon: CheckCircle2, color: '#8B9A7D', hint: tasks.length ? `${Math.round(((tasks.length - open.length) / tasks.length) * 100)}% of all tasks` : '', onClick: () => setView('done'), active: view === 'done' },
  ];

  return (
    <Page
      selection={pick.selection}
      search="Search tasks"
      actions={[
        { id: 'add-task', label: 'Add a task', icon: Plus, variant: 'secondary', onClick: () => setEditing('new') },
        { id: 'suggested', label: 'Add suggested tasks', icon: Sparkles, onClick: () => suggest.run(), disabled: suggest.pending },
      ]}
      hero={(
        <AdminPageHero
          title="To-do list"
          description="Who’s doing what before the big day, and by when."
          breadcrumb="To-do list"
        />
      )}
      summary={<AdminSummaryCards cards={cards} columns={4} />}
      panel={{ id: 'tasks', title: 'Tasks', icon: ListTodo, items: VIEWS, activeId: view, onChange: setView }}
    >
      <SuggestionCards />
      {tasks.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          message={data?.wedding_date
            ? 'No tasks yet. Start with our suggested checklist — dated from your wedding day — and make it your own.'
            : 'No tasks yet. Start with our suggested checklist; set your wedding date in Settings and the tasks will be dated for you.'}
          action={<Button edit icon={Sparkles} variant="secondary" action={suggest}>Add suggested tasks</Button>}
        />
      ) : shown.length === 0 ? (
        <EmptyState icon={ListTodo} message={q ? `No tasks match “${searchQuery}”.` : view === 'done' ? 'Nothing ticked off yet.' : view === 'mine' ? 'Nothing assigned to you.' : 'All done — nothing left to do!'} />
      ) : view === 'done' ? (
        <TaskList tasks={shown} toggle={toggle} pick={pick.table} />
      ) : (
        <div>
          {BUCKETS.map((bucket) => {
            const rows = shown.filter((t) => bucketFor(t.due_date) === bucket.id);
            if (!rows.length) return null;
            return (
              <Block key={bucket.id} title={<span className={bucket.tone}>{labelCase(bucket.label)} <span className="text-sm font-normal text-tone-500">{rows.length}</span></span>}>
                <TaskList tasks={rows} toggle={toggle} pick={pick.table} />
              </Block>
            );
          })}
        </div>
      )}

      <TaskModal
        open={editing !== null}
        task={editing === 'new' ? null : editing}
        people={data?.people ?? []}
        onClose={() => setEditing(null)}
        onSave={(values) => save.run(editing === 'new' ? null : editing.id, values)}
      />
    </Page>
  );
}

function TaskList({ tasks, toggle, pick }) {
  const { canEdit } = useRole();
  return (
    <ul className="divide-y divide-tone-100">
      {tasks.map((task) => {
        const done = !!task.completed_at;
        return (
          <PickRow
            key={task.id}
            picked={pick.selectedId === task.id}
            onPick={() => pick.onSelect(pick.selectedId === task.id ? null : task.id)}
            title={<span className={done ? 'font-medium text-tone-500 line-through' : undefined}>{task.title}</span>}
            leading={(
              <button
                type="button"
                onClick={() => toggle.run(task.id)}
                disabled={!canEdit}
                aria-pressed={done}
                aria-label={done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as done`}
                className="mt-0.5 shrink-0 text-accent disabled:opacity-50"
              >
                {done ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
              </button>
            )}
            trailing={task.priority === 'high' && !done && <Badge tone="risk">Important</Badge>}
          >
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-tone-500">
              <span>{TASK_CATEGORIES[task.category] || task.category}</span>
              {task.due_date && <span>Due {new Date(`${task.due_date}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</span>}
              {task.assignee && <span className="inline-flex items-center gap-1"><User className="h-3 w-3" aria-hidden="true" />{task.assignee.name}</span>}
              {task.remind_at && !done && (
                <span className="inline-flex items-center gap-1"><Bell className="h-3 w-3" aria-hidden="true" />
                  {task.reminded_at ? 'Reminded' : `Reminder ${new Date(task.remind_at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`}
                </span>
              )}
            </div>
            {task.notes && <div className="mt-1 whitespace-pre-wrap text-sm text-tone-600">{task.notes}</div>}
          </PickRow>
        );
      })}
    </ul>
  );
}

const EMPTY = { title: '', notes: '', category: 'general', priority: 'normal', due_date: '', assigned_to: '', reminder: 'none', custom: '' };

function TaskModal({ open, task, people, onClose, onSave }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!open) return;
    if (!task) { setForm(EMPTY); return; }
    const preset = reminderPresetFor(task.remind_at, task.due_date);
    setForm({
      title: task.title, notes: task.notes || '', category: task.category, priority: task.priority, due_date: task.due_date || '',
      assigned_to: task.assigned_to ?? '', reminder: preset, custom: preset === 'custom' && task.remind_at ? toLocalInput(task.remind_at) : '',
    });
  }, [open, task]);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const needsDate = REMINDER_PRESETS[form.reminder]?.days !== undefined && !form.due_date;

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        title: form.title, notes: form.notes || null, category: form.category, priority: form.priority,
        due_date: form.due_date || null, assigned_to: form.assigned_to ? Number(form.assigned_to) : null,
        remind_at: reminderAt(form.reminder, form.due_date, form.custom),
      });
      onClose();
    } catch {
      // The action already showed the error; keep the form open.
    }
    setSaving(false);
  };

  return (
    <AdminModal isOpen={open} onClose={onClose} title={task ? 'Edit task' : 'Add a task'} size="lg">
      <form onSubmit={submit} className="space-y-4">
        <AdminInput label="What needs doing?" required value={form.title} onChange={set('title')} placeholder="e.g. Confirm the tent supplier" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AdminSelect label="Category" value={form.category} onChange={set('category')}>
            {Object.entries(TASK_CATEGORIES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </AdminSelect>
          <AdminSelect label="Priority" value={form.priority} onChange={set('priority')}>
            <option value="low">Low</option><option value="normal">Normal</option><option value="high">Important</option>
          </AdminSelect>
          <AdminInput label="Due date" type="date" value={form.due_date} onChange={set('due_date')} />
          <AdminSelect label="Who’s doing it" value={form.assigned_to} onChange={set('assigned_to')}>
            <option value="">No one yet</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </AdminSelect>
          <AdminSelect label="Reminder" value={form.reminder} onChange={set('reminder')}>
            {Object.entries(REMINDER_PRESETS).map(([key, p]) => <option key={key} value={key}>{p.label}</option>)}
          </AdminSelect>
          {form.reminder === 'custom' && <AdminInput label="Remind me on" type="datetime-local" required value={form.custom} onChange={set('custom')} />}
        </div>
        {needsDate && <p className="-mt-2 text-xs text-amber-700">Add a due date for this reminder.</p>}
        <p className="-mt-2 text-xs text-tone-500">Reminders go by email to the person doing it (or the wedding’s owners), and show in your notifications.</p>
        <AdminTextarea label="Notes" rows={2} value={form.notes} onChange={set('notes')} />
        <Button edit type="submit" variant="secondary" fullWidth loading={saving} disabled={needsDate} icon={Save}>Save task</Button>
      </form>
    </AdminModal>
  );
}

/** An ISO time as a datetime-local value in the browser's time zone. */
function toLocalInput(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
