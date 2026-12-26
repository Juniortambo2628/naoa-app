import { useState, useEffect } from 'react';
import { Calendar, Plus, Trash2, Edit, Save, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useSchedule } from '../../hooks/useApiHooks';
import { scheduleService } from '../../services/api';
import { Badge, Button } from '@okjt/ui';
import Page, { PickRow } from '../../components/admin/Page';
import { TwoPaneForm, FieldError } from '@okjt/dashboard';
import { AdminPageHero, AdminModal, EmptyState, useSearch, AdminInput, AdminTextarea, AdminSelect, useAdminAction, useRowSelection } from '@okjt/dashboard';

export default function AdminSchedule() {
  const navigate = useNavigate();
  const { data: events = [], isLoading: loading, refetch } = useSchedule();
  const [modalOpen, setModalOpen] = useState(false);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [targetEventId, setTargetEventId] = useState(null);
  const { searchQuery } = useSearch();
  const [activeEventId, setActiveEventId] = useState(null);

  useEffect(() => {
    if (events.length > 0 && !targetEventId) {
      setTargetEventId(events[0].id);
    }
  }, [events, targetEventId]);

  const handleAddItem = (eventId) => {
    setSelectedItem(null);
    setTargetEventId(eventId);
    setModalOpen(true);
  };

  const handleCreateEvent = () => {
      setSelectedEvent(null);
      setEventModalOpen(true);
  };

  const handleEditEvent = (event) => {
      setSelectedEvent(event);
      setEventModalOpen(true);
  };

  const deleteEvent = useAdminAction((eventId) => scheduleService.deleteEvent(eventId), {
      confirm: 'Are you sure you want to delete this event? This will also delete all its schedule items.',
      error: 'Failed to delete event',
      onSuccess: () => refetch(),
  });
  const handleDeleteEvent = deleteEvent.run;

  const handleEditItem = (item, eventId) => {
    setSelectedItem(item);
    setTargetEventId(eventId);
    setModalOpen(true);
  };

  const deleteItem = useAdminAction((itemId) => scheduleService.deleteItem(itemId), {
      confirm: 'Delete this schedule item?',
      error: 'Failed to delete item',
      onSuccess: () => refetch(),
  });

  // Saves re-throw so the form stays open when they fail.
  const saveItem = useAdminAction((data) => (selectedItem
      ? scheduleService.updateItem(selectedItem.id, data)
      : scheduleService.createItem(targetEventId, data)), {
      key: () => 'save-item',
      error: 'Failed to save',
      rethrow: true,
      onSuccess: () => refetch(),
  });
  const saveEvent = useAdminAction((data) => (selectedEvent
      ? scheduleService.updateEvent(selectedEvent.id, data)
      : scheduleService.createEvent(data)), {
      key: () => 'save-event',
      error: 'Failed to save event',
      rethrow: true,
      onSuccess: () => refetch(),
  });
  const handleSaveItem = saveItem.run;
  const handleSaveEvent = saveEvent.run;

  const filteredEvents = events.map(event => {
      const activeSearch = searchQuery || '';
      const searchLower = activeSearch.toLowerCase();
      
      const filteredItems = (event.schedule_items || []).filter(item => 
          item.status !== 'deleted' && (
              item.title.toLowerCase().includes(searchLower) || 
              (item.location && item.location.toLowerCase().includes(searchLower))
          )
      );

      const matchesEvent = event.name.toLowerCase().includes(searchLower) || 
                           (event.venue && event.venue.toLowerCase().includes(searchLower));

      if (matchesEvent || filteredItems.length > 0) {
          return { ...event, display_items: filteredItems, visible: true };
      }
      return { ...event, visible: false };
  }).filter(e => e.visible);

  // The panel lists the events; the selected one's items are shown on the left.
  const activeEvent = filteredEvents.find(e => e.id === activeEventId) || filteredEvents[0] || null;
  const formatDate = (date) => new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

  const pick = useRowSelection(activeEvent?.display_items || [], (item) => ({
    label: item.title,
    actions: [
      { id: 'edit-item', label: 'Edit', icon: Edit, variant: 'secondary', onClick: () => handleEditItem(item, activeEvent.id) },
      { id: 'delete-item', label: 'Delete', icon: Trash2, variant: 'danger', action: deleteItem, args: [item.id] },
    ],
  }));

  return (
    <Page
        title="Events"
        card={{ title: activeEvent?.name, description: activeEvent && [activeEvent.event_date && formatDate(activeEvent.event_date), activeEvent.event_time?.slice(0, 5), activeEvent.venue].filter(Boolean).join(' · ') }}
        selection={pick.selection}
        actions={[
          {
            id: 'add-item',
            label: 'Add Item',
            icon: Plus,
            variant: 'secondary',
            onClick: () => handleAddItem(activeEvent.id),
            hidden: !activeEvent,
          },
          { id: 'add-event', label: 'Add Major Event', icon: Calendar, onClick: handleCreateEvent },
          { id: 'plan-traditions', label: 'Plan traditional ceremonies', icon: Sparkles, onClick: () => navigate('/admin/dashboard/plan') },
          { id: 'edit-event', label: 'Edit Event', icon: Edit, onClick: () => handleEditEvent(activeEvent), hidden: !activeEvent },
          {
            id: 'delete-event',
            label: 'Delete Event',
            icon: Trash2,
            variant: 'danger',
            onClick: () => handleDeleteEvent(activeEvent.id),
            // The wedding day stays: every guest is invited to it.
            hidden: !activeEvent || activeEvent.is_main,
          },
        ]}
        hero={
          <AdminPageHero
            title="Schedule Management"
            description={`${events.length} major events scheduled`}
            breadcrumb="Schedule"
          />
        }
        search="Search schedule…"
        panel={{
          id: 'schedule',
          title: 'Major Events',
          icon: Calendar,
          subtitle: searchQuery
            ? `${filteredEvents.length} of ${events.length} match your search`
            : `${events.length} ${events.length === 1 ? 'event' : 'events'}`,
          items: filteredEvents.map(event => ({
            id: event.id,
            label: event.is_main ? `${event.name} · wedding day` : event.name,
            description: [event.event_date && formatDate(event.event_date), event.venue].filter(Boolean).join(' · '),
            count: event.display_items.length,
          })),
          activeId: activeEvent?.id,
          onChange: setActiveEventId,
        }}
      >
          {loading ? (
          <EmptyState loading />
        ) : !activeEvent ? (
          <EmptyState icon={Calendar} message="No events yet" searchQuery={searchQuery} action={{ label: 'Add an event', onClick: handleCreateEvent }} />
        ) : (
          <>
            <div className="mb-4 space-y-1 text-sm text-tone-600">
              {activeEvent.description && <p>{activeEvent.description}</p>}
              {activeEvent.dress_code && <p><span className="font-medium text-ink">Dress code:</span> {activeEvent.dress_code}</p>}
              {activeEvent.bring?.length > 0 && <p><span className="font-medium text-ink">Guests bring:</span> {activeEvent.bring.join(', ')}</p>}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <Badge tone={activeEvent.is_main || activeEvent.visibility === 'public' ? 'ok' : 'wait'}>
                  {activeEvent.is_main || activeEvent.visibility === 'public' ? 'On the public programme' : 'Only invited guests see it'}
                </Badge>
                {activeEvent.hosted_at && <Badge mark={false}>{HOSTED_AT_LABELS[activeEvent.hosted_at]}</Badge>}
                <Link to={`/admin/dashboard/guests?event=${activeEvent.id}`} className="text-sm font-medium text-accent hover:underline">
                  {activeEvent.invited_count ?? 0} invited: see the guest list
                </Link>
              </div>
            </div>

            <ul className="divide-y divide-tone-100 border-t border-tone-100">
              {activeEvent.display_items.map(item => (
                <PickRow
                  key={item.id}
                  title={item.title}
                  picked={pick.table.selectedId === item.id}
                  onPick={() => pick.table.onSelect(pick.table.selectedId === item.id ? null : item.id)}
                  leading={<span className="w-24 shrink-0 text-sm font-semibold tabular-nums text-ink sm:w-28">{[item.start_time.slice(0, 5), item.end_time?.slice(0, 5)].filter(Boolean).join('–')}</span>}
                >
                  {item.location && <p className="text-sm text-tone-500">{item.location}</p>}
                </PickRow>
              ))}
            </ul>
            {activeEvent.display_items.length === 0 && (
              <p className="py-4 text-center text-tone-500">
                {searchQuery ? 'No matching items in this event.' : 'No items yet. Use Add Item to plan this event.'}
              </p>
            )}
          </>
        )}

      <ScheduleModal 
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveItem}
        item={selectedItem}
      />

      <EventModal
        isOpen={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        onSave={handleSaveEvent}
        event={selectedEvent}
      />
    </Page>
  );
}

const HOSTED_AT_LABELS = {
    bride_home: 'Bride’s family home',
    groom_home: 'Groom’s family home',
    venue: 'A venue',
    other: 'Somewhere else',
};

const blankEvent = () => ({
    name: '',
    event_date: new Date().toISOString().split('T')[0],
    event_time: '',
    venue: '',
    description: '',
    hosted_at: '',
    visibility: 'invited_only',
    dress_code: '',
    bring: '',
});

/** Setting up a major event: four short sections and a check, in two panes (plan §5.1). */
function EventModal({ isOpen, onClose, onSave, event }) {
    const initial = event ? {
        name: event.name || '',
        event_date: event.event_date ? event.event_date.split('T')[0] : '',
        event_time: event.event_time?.slice(0, 5) || '',
        venue: event.venue || '',
        description: event.description || '',
        hosted_at: event.hosted_at || '',
        visibility: event.visibility || 'public',
        dress_code: event.dress_code || '',
        bring: (event.bring || []).join('\n'),
    } : blankEvent();
    const niceDate = (d) => (d ? new Date(`${d}T00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) : null);

    return (
        <TwoPaneForm
            open={isOpen}
            title={event ? `Edit ${event.name}` : 'Add a major event'}
            subtitle="Ceremonies like the ruracio, the church service or the reception each get their own invitations, guest list and run-sheet."
            initial={initial}
            draftKey={event ? null : 'event-new'}
            submitLabel={event ? 'Save the event' : 'Create the event'}
            onClose={onClose}
            validate={(v) => ({
                name: v.name.trim() ? null : 'Give the event a name',
                event_date: v.event_date ? null : 'Choose the date',
            })}
            onSubmit={(v) => onSave({
                ...v,
                event_time: v.event_time || null,
                venue: v.venue || null,
                hosted_at: v.hosted_at || null,
                bring: v.bring.split('\n').map((line) => line.trim()).filter(Boolean),
            })}
            sections={[
                {
                    id: 'what', label: 'What and when', hint: 'Name, date and time', fields: ['name', 'event_date', 'event_time'],
                    render: ({ field, error }) => (
                        <>
                            <AdminInput label="Event name" required placeholder="e.g. Ayie, Ruracio, Wedding Day" {...field('name')} />
                            <FieldError message={error('name')} />
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <AdminInput label="Date" type="date" required {...field('event_date')} />
                                <AdminInput label="Start time" type="time" {...field('event_time')} />
                            </div>
                            <FieldError message={error('event_date')} />
                        </>
                    ),
                    summary: (v) => [['Name', v.name], ['Date', niceDate(v.event_date)], ['Starts', v.event_time]],
                },
                {
                    id: 'where', label: 'Where', hint: 'Home or venue', fields: ['hosted_at', 'venue'],
                    render: ({ field }) => (
                        <>
                            <AdminSelect label="Where" {...field('hosted_at')}>
                                <option value="">Not set</option>
                                {Object.entries(HOSTED_AT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </AdminSelect>
                            <AdminInput label="Venue or home address" placeholder="Can be added later" {...field('venue')} />
                        </>
                    ),
                    summary: (v) => [['Where', HOSTED_AT_LABELS[v.hosted_at]], ['Address', v.venue]],
                },
                {
                    id: 'guests', label: 'For guests', hint: 'What the invitation says', fields: ['description', 'dress_code', 'bring'],
                    intro: 'Shown on this event’s invitation and on the wedding site.',
                    render: ({ field }) => (
                        <>
                            <AdminTextarea label="Description" rows={3} placeholder="What happens at this event" {...field('description')} />
                            <AdminInput label="Dress code" placeholder="e.g. Smart traditional" {...field('dress_code')} />
                            <AdminTextarea label="What guests bring (one per line)" rows={3} placeholder="e.g. An envelope for the bride’s mother" {...field('bring')} />
                        </>
                    ),
                    summary: (v) => [['Description', v.description], ['Dress code', v.dress_code], ['Guests bring', v.bring && v.bring.split('\n').filter(Boolean).join(', ')]],
                },
                ...(event?.is_main ? [] : [{
                    id: 'visibility', label: 'Who sees it', hint: 'On the wedding site', fields: ['visibility'],
                    render: ({ field }) => (
                        <AdminSelect label="Who can see it on the wedding site" {...field('visibility')}>
                            <option value="invited_only">Only guests invited to it</option>
                            <option value="public">Everyone with the site link</option>
                        </AdminSelect>
                    ),
                    summary: (v) => [['Shown to', v.visibility === 'public' ? 'Everyone with the site link' : 'Only guests invited to it']],
                }]),
            ]}
        />
    );
}

function ScheduleModal({ isOpen, onClose, onSave, item }) {
    const [formData, setFormData] = useState({
        title: '',
        start_time: '',
        end_time: '',
        description: '',
        location: '',
        type: 'ceremony'
    });
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (item) {
            setFormData({
                title: item.title || '',
                start_time: item.start_time?.slice(0,5) || '',
                end_time: item.end_time?.slice(0,5) || '',
                description: item.description || '',
                location: item.location || '',
                type: item.type || 'ceremony'
            });
        } else {
            setFormData({ 
                title: '', 
                start_time: '', 
                end_time: '', 
                description: '', 
                location: '', 
                type: 'ceremony' 
            });
        }
    }, [item, isOpen]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await onSave(formData);
            onClose();
        } catch {
            // Reported by the save action; keep the form open.
        }
        setLoading(false);
    };

    return (
        <AdminModal isOpen={isOpen} onClose={onClose} title={item ? 'Edit Event' : 'Add Event'} size="md">
            <form onSubmit={handleSubmit} className="space-y-4">
                <AdminInput label="Title" required value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} />
                <div className="grid grid-cols-2 gap-4">
                    <AdminInput label="Start Time" type="time" required value={formData.start_time} onChange={e => setFormData({...formData, start_time: e.target.value})} />
                    <AdminInput label="End Time" type="time" value={formData.end_time} onChange={e => setFormData({...formData, end_time: e.target.value})} />
                </div>
                <AdminInput label="Location" value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} />
                <AdminTextarea label="Description" rows={3} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
                <Button edit type="submit" variant="secondary" fullWidth loading={loading} icon={Save}>Save Event</Button>
            </form>
        </AdminModal>
    );
}
