import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import { CheckCircle, XCircle, MessageSquare, Utensils, Users, Mail, Phone, Hash, ExternalLink } from 'lucide-react';
import { useGuests } from '../../hooks/useApiHooks';
import { Badge, labelCase } from '@okjt/ui';
import { AdminPageHero, AdminSummaryCards, EmptyState, useSearch } from '@okjt/dashboard';
import Page, { Block } from '../../components/admin/Page';
import { guestListLink } from '../../utils/rsvp';

const FILTERS = [
    { id: 'all', label: 'All responses', icon: Users },
    { id: 'attending', label: 'Attending', icon: CheckCircle },
    { id: 'declined', label: 'Declined', icon: XCircle },
    { id: 'with_messages', label: 'With messages', icon: MessageSquare },
];

function matchesFilter(guest, filter) {
    if (filter === 'attending') return guest.rsvp_status === 'confirmed';
    if (filter === 'declined') return guest.rsvp_status === 'declined';
    if (filter === 'with_messages') return !!guest.rsvp_message;
    return true;
}

export default function AdminRSVPs() {
    const { data: guestsData, isLoading } = useGuests();
    const { searchQuery } = useSearch();
    const [rsvps, setRsvps] = useState([]);
    const navigate = useNavigate();
    const [filter, setFilter] = useState('all');
    const [selectedId, setSelectedId] = useState(null);
    const [stats, setStats] = useState({ total: 0, attending: 0, declined: 0, withMessage: 0 });

    useEffect(() => {
        if (guestsData) {
            const allGuests = guestsData.data || guestsData;
            
            // Filter to only those who have responded
            const responded = allGuests.filter(g => g.rsvp_status !== 'pending');
            
            // Sort by latest update
            responded.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
            
            // Group by primary guest to reduce redundancy
            // We only want to show each "response session" as one card
            const primaryGuests = responded.filter(g => !g.parent_guest_id);
            
            setRsvps(primaryGuests);
            
            // Statistics (Headcount)
            const confirmedCount = responded.filter(g => g.rsvp_status === 'confirmed').length;
            const declinedCount = responded.filter(g => g.rsvp_status === 'declined').length;
            const messageCount = primaryGuests.filter(g => g.rsvp_message).length;

            setStats({
                total: primaryGuests.length,
                attending: confirmedCount,
                declined: declinedCount,
                withMessage: messageCount
            });
        }
    }, [guestsData]);

    const filteredRsvps = rsvps.filter(guest => {
        if (!searchQuery) return true;
        const query = searchQuery.toLowerCase();
        
        // Search primary guest and their plus-ones
        const matchesPrimary = (
            guest.name.toLowerCase().includes(query) ||
            (guest.rsvp_message && guest.rsvp_message.toLowerCase().includes(query)) ||
            (guest.dietary_notes && guest.dietary_notes.toLowerCase().includes(query))
        );
        
        const matchesPlusOnes = guest.plus_ones?.some(po => 
            po.name.toLowerCase().includes(query) || 
            (po.dietary_notes && po.dietary_notes.toLowerCase().includes(query))
        );

        const matchesQuery = matchesPrimary || matchesPlusOnes;
        if (!matchesQuery) return false;

        return matchesFilter(guest, filter);
    });

    if (isLoading) {
        return <EmptyState loading />;
    }

    const statCards = [
        { label: 'Total Responses', value: stats.total, icon: Users, color: '#4A3F35' },
        { label: 'Attending', value: stats.attending, icon: CheckCircle, color: '#8B9A7D' },
        { label: 'Declined', value: stats.declined, icon: XCircle, color: '#D4A59A' },
        { label: 'With Messages', value: stats.withMessage, icon: MessageSquare, color: '#A67B5B' },
    ];

    // The panel lists the households that replied; the selected one is shown in full on the left.
    const selected = filteredRsvps.find((guest) => guest.id === selectedId) || filteredRsvps[0] || null;
    const filterLabel = FILTERS.find((f) => f.id === filter)?.label;

    return (
        <Page
            title="Responses"
            card={selected ? { title: selected.name, description: `${selected.group ? `${selected.group} · ` : ''}Replied ${formatWhen(selected.updated_at)}`, actions: <Status status={selected.rsvp_status} /> } : {}}
            actions={selected ? [{ id: 'open-guest', label: 'Open in guest list', icon: ExternalLink, readOnly: true, onClick: () => navigate(guestListLink({ q: selected.name })) }] : []}
            hero={
                <AdminPageHero
                    title="RSVP Responses & Messages"
                    description="Who replied, and what they said."
                    breadcrumb="RSVPs"
                />
            }
            summary={<AdminSummaryCards cards={statCards} columns={4} />}
            search="Search RSVPs…"
            filters={{
              groups: [{
                id: 'responses',
                label: 'Show',
                options: FILTERS.map((f) => ({ id: f.id, label: `${f.label} (${rsvps.filter((guest) => matchesFilter(guest, f.id)).length})` })),
                value: filter,
                onChange: setFilter,
              }],
            }}
            panel={{
              id: 'rsvps',
              title: 'Responses',
              icon: MessageSquare,
              subtitle: filter === 'all' && !searchQuery
                ? `${rsvps.length} households replied · newest first`
                : `${filteredRsvps.length} of ${rsvps.length} · ${filterLabel}${searchQuery ? ' matching your search' : ''}`,
              items: filteredRsvps.map((guest) => ({
                id: guest.id,
                label: guest.name,
                description: responseSummary(guest),
                muted: guest.rsvp_status === 'declined',
              })),
              activeId: selected?.id,
              onChange: setSelectedId,
            }}
        >
                {!selected ? (
                    <EmptyState
                        icon={CheckCircle}
                        message={searchQuery || filter !== 'all' ? 'No responses match' : 'No RSVPs have been submitted yet'}
                        searchQuery={searchQuery}
                    />
                ) : (
                    <ResponseDetail key={selected.id} guest={selected} />
                )}
        </Page>
    );
}

const formatWhen = (date) => new Date(date).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

/** "Attending · party of 3 · 2 days ago" for the panel row. */
function responseSummary(guest) {
    const party = 1 + (guest.plus_ones?.length || 0);
    return [
        guest.rsvp_status === 'confirmed' ? 'Attending' : 'Declined',
        party > 1 ? `party of ${party}` : null,
        guest.rsvp_message ? 'message' : null,
        formatDistanceToNow(new Date(guest.updated_at), { addSuffix: true }),
    ].filter(Boolean).join(' · ');
}

function Status({ status }) {
    const attending = status === 'confirmed';
    return <Badge tone={attending ? 'ok' : status === 'declined' ? 'risk' : 'wait'}>{attending ? 'Attending' : status === 'declined' ? 'Declined' : 'Pending'}</Badge>;
}

/** Everything about one household's response. */
function ResponseDetail({ guest }) {
    const party = [guest, ...(guest.plus_ones || [])];
    const attendingCount = party.filter((p) => p.rsvp_status === 'confirmed').length;
    const contact = [
        guest.email && { icon: Mail, label: guest.email, href: `mailto:${guest.email}` },
        guest.phone && { icon: Phone, label: guest.phone, href: `tel:${guest.phone}` },
        guest.unique_code && { icon: Hash, label: `Code ${guest.unique_code}` },
    ].filter(Boolean);

    return (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
            {contact.length > 0 && (
                <div className="mb-5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-tone-600">
                    {contact.map((item) => {
                        const Icon = item.icon;
                        return item.href ? (
                            <a key={item.label} href={item.href} className="inline-flex min-w-0 items-center gap-1.5 break-words hover:text-accent"><Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{item.label}</a>
                        ) : (
                            <span key={item.label} className="inline-flex items-center gap-1.5"><Icon className="h-3.5 w-3.5" aria-hidden="true" />{item.label}</span>
                        );
                    })}
                </div>
            )}

            <Block title="Message">
                {guest.rsvp_message
                    ? <blockquote className="border-l-2 border-accent pl-4 leading-relaxed text-body">“{guest.rsvp_message.replace(/^["“]+|["”]+$/g, '')}”</blockquote>
                    : <p className="text-sm text-tone-500">No message.</p>}
            </Block>

            <Block title={labelCase(`Party: ${attendingCount} of ${party.length} attending`)}>
                <ul className="divide-y divide-tone-100">
                    {party.map((member) => (
                        <li key={member.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                            <span className="min-w-0 flex-1 basis-40">
                                <span className="font-medium text-ink">{member.name}</span>
                                {member.id === guest.id && <span className="ml-2 text-xs text-tone-500">Main guest</span>}
                                <span className="flex items-center gap-1.5 text-sm text-tone-500">
                                    {member.dietary_notes ? <><Utensils className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />{member.dietary_notes}</> : 'No dietary needs'}
                                </span>
                            </span>
                            <Status status={member.rsvp_status} />
                        </li>
                    ))}
                </ul>
            </Block>

            {guest.song_request && (
                <Block title="Song Request">
                    <p className="text-sm text-body">{guest.song_request}</p>
                </Block>
            )}
        </motion.div>
    );
}
