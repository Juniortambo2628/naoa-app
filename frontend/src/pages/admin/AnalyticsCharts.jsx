import { PieChart, Pie, Cell, BarChart, Bar, AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useState } from 'react';
import { Users, UserCheck, Clock, BarChart2, RefreshCw, PieChart as PieIcon, TrendingUp, CalendarDays } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { formatEventDate } from '../../utils/events';
import { useAnalytics } from '../../hooks/useApiHooks';
import { RSVP_STATUSES, RSVP_ORDER, guestListLink } from '../../utils/rsvp';
import { AdminPageHero, AdminRecordTable, AdminSummaryCards, EmptyState, QueryError } from '@okjt/dashboard';
import Page from '../../components/admin/Page';

// The charts' words, lines and tooltips follow the dashboard's light or dark look.
const AXIS = { stroke: 'var(--color-tone-500)', fontSize: 12 };
const GRID = 'var(--okjt-glass-line)';
const TOOLTIP = {
    contentStyle: { borderRadius: 12, border: '1px solid var(--okjt-glass-line)', background: 'var(--okjt-glass-solid)', color: 'var(--color-ink)' },
    itemStyle: { color: 'var(--color-ink)' },
    labelStyle: { color: 'var(--color-tone-500)' },
};


const REPORTS = [
    { id: 'status', label: 'RSVP Status', icon: PieIcon, description: 'How everyone invited has replied' },
    { id: 'groups', label: 'Guest Groups', icon: BarChart2, description: 'Replies within each group' },
    { id: 'timeline', label: 'Response Timeline', icon: TrendingUp, description: 'Confirmations over time' },
    { id: 'events', label: 'By Event', icon: CalendarDays, description: 'Each event’s guest list and replies' },
];

const CAPTIONS = {
    groups: 'RSVP status within each group. Click a group to see its guests.',
    timeline: 'Everyone who has said yes, added up day by day.',
};

export default function AnalyticsCharts() {
    const { data, isLoading, isFetching, isError, error, refetch } = useAnalytics();
    const navigate = useNavigate();
    const [report, setReport] = useState('status');

    if (isLoading) {
        return <EmptyState loading />;
    }

    if (isError && !data) {
        return <div className="pt-8"><QueryError what="analytics" error={error} onRetry={refetch} /></div>;
    }

    if (!data) {
        return <EmptyState icon={BarChart2} message="No analytics data available" />;
    }

    const { rsvpStatus, groups, summary, timeline, events = [] } = data;

    const statCards = [
        { label: 'Total Invited', value: summary.totalGuests, icon: Users, color: '#A67B5B' },
        { label: 'Confirmed', value: summary.totalConfirmed, icon: UserCheck, color: '#8B9A7D' },
        { label: 'Pending', value: summary.pendingResponses, icon: Clock, color: '#D4A59A' },
    ];

    return (
        <Page
            card={{ description: CAPTIONS[report], flush: report === 'events' }}
            actions={[{ id: 'refresh', readOnly: true, label: isFetching ? 'Refreshing...' : 'Refresh', icon: RefreshCw, onClick: () => refetch(), disabled: isFetching }]}
            hero={
                <AdminPageHero
                    title="Analytics & Reports"
                    description="How your guests are replying"
                    breadcrumb="Analytics"
                />
            }
            summary={<AdminSummaryCards cards={statCards} columns={3} />}
            panel={{
                id: 'analytics',
                title: 'Reports',
                icon: BarChart2,
                items: REPORTS,
                activeId: report,
                onChange: setReport,
            }}
        >
                {/* One report at a time, picked in the side panel */}
                {report === 'status' && (
                    <ResponsiveContainer width="100%" height={340}>
                        <PieChart>
                            <Pie
                                data={rsvpStatus}
                                cx="50%"
                                cy="50%"
                                innerRadius={80}
                                outerRadius={120}
                                dataKey="value"
                                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                            >
                                {rsvpStatus.map((entry) => (
                                    <Cell key={entry.name} fill={RSVP_STATUSES[entry.name.toLowerCase()]?.color || '#A67B5B'} />
                                ))}
                            </Pie>
                            <Tooltip {...TOOLTIP} />
                        </PieChart>
                    </ResponsiveContainer>
                )}

                {/* Group Distribution — RSVP split per group; click a bar to open that group */}
                {report === 'groups' && (
                    groups.length > 0 ? (
                        <ResponsiveContainer width="100%" height={Math.max(250, groups.length * 40)}>
                            <BarChart
                                data={groups}
                                layout="vertical"
                                margin={{ left: 8, right: 16 }}
                                onClick={(e) => e?.activeLabel && navigate(guestListLink({ group: e.activeLabel, status: 'all' }))}
                                className="cursor-pointer"
                            >
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={GRID} />
                                <XAxis type="number" allowDecimals={false} {...AXIS} />
                                <YAxis type="category" dataKey="name" width={110} {...AXIS} />
                                <Tooltip {...TOOLTIP} cursor={{ fill: 'rgba(166, 123, 91, 0.06)' }} />
                                <Legend />
                                {RSVP_ORDER.map((status, index) => (
                                    <Bar
                                        key={status}
                                        dataKey={status}
                                        name={RSVP_STATUSES[status].label}
                                        stackId="rsvp"
                                        fill={RSVP_STATUSES[status].color}
                                        radius={index === RSVP_ORDER.length - 1 ? [0, 4, 4, 0] : 0}
                                    />
                                ))}
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="flex items-center justify-center h-[250px] text-tone-500 text-sm">
                            No guest groups found
                        </div>
                    )
                )}

                {/* Each event's own list: the wedding day and the ceremonies around it */}
                {report === 'events' && (
                    <AdminRecordTable
                        label="By event"
                        rows={events}
                        detailTitle={(event) => event.name}
                        columns={[
                            {
                                id: 'name', label: 'Event', primary: true, detail: (event) => formatEventDate(event.event_date),
                                render: (event) => (
                                    <Link to={event.is_main ? '/admin/dashboard/guests' : `/admin/dashboard/guests?event=${event.id}`} className="hover:underline">
                                        {event.name}{event.is_main ? ' (wedding day)' : ''}
                                    </Link>
                                ),
                            },
                            { id: 'invited', label: 'Invited', width: '6.5rem', align: 'right', phone: true },
                            { id: 'confirmed', label: 'Coming', width: '6.5rem', align: 'right' },
                            { id: 'pending', label: 'Pending', width: '6.5rem', align: 'right' },
                            { id: 'declined', label: 'Not coming', width: '7.5rem', align: 'right' },
                            { id: 'checked_in', label: 'Checked in', width: '7.5rem', align: 'right' },
                        ]}
                    />
                )}

                {/* RSVP Timeline Graph */}
                {report === 'timeline' && (
                    timeline && timeline.length > 0 ? (
                        <ResponsiveContainer width="100%" height={340}>
                            <AreaChart data={timeline} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#A67B5B" stopOpacity={0.4}/>
                                        <stop offset="95%" stopColor="#A67B5B" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <XAxis dataKey="date" {...AXIS} tickMargin={10} />
                                <YAxis {...AXIS} tickMargin={10} />
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={GRID} />
                                <Tooltip {...TOOLTIP} />
                                <Area 
                                    type="monotone" 
                                    dataKey="total" 
                                    name="Total Confirmed" 
                                    stroke="#A67B5B" 
                                    strokeWidth={3} 
                                    fillOpacity={1} 
                                    fill="url(#colorTotal)" 
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="flex items-center justify-center h-[300px] text-tone-400">
                            Not enough data for timeline
                        </div>
                    )
                )}
        </Page>
    );
}


