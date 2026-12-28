import { useState } from 'react';
import { useSearch, EmptyState, AdminPageHero, ToggleButton, useAdminAction } from '@okjt/dashboard';
import Page from '../../components/admin/Page';
import { contentService } from '../../services/api';
import { Layout, Check, X, Save, Eye, EyeOff, Sparkles, Home, Calendar, Users, Image as ImageIcon, Gift, Music, ListMusic, History, MessageSquare, HelpCircle, FileText, Globe, Clock, Mail, Languages } from 'lucide-react';
import { useContent } from '../../context/ContentContext';

const MODULES = [
    { key: 'home_hero', label: 'Home Hero', icon: Home, description: 'Main landing section with couple names and venue.' },
    { key: 'countdown', label: 'Countdown Timer', icon: Calendar, description: 'Countdown to the big day.' },
    { key: 'our_story', label: 'Our Story', icon: Sparkles, description: 'The story of how you met.' },
    { key: 'events', label: 'Wedding Timeline (Home)', icon: Clock, description: 'The timeline section displayed on your home page.' },
    { key: 'gallery', label: 'Gallery', icon: ImageIcon, description: 'Photo gallery section.' },
    { key: 'rsvp', label: 'RSVP Feature', icon: Users, description: 'The RSVP system and respond button.' },
    { key: 'gifts', label: 'Gift Registry', icon: Gift, description: 'Gift registry and message.' },
    { key: 'programme_page', label: 'Events Page (Full)', icon: FileText, description: 'The dedicated page showing your full wedding schedule.' },
    { key: 'songs_page', label: 'Song Requests', icon: Music, description: 'Allow guests to request songs.' },
    { key: 'playlist', label: 'Playlist', icon: ListMusic, description: 'Your playlist, on the songs page.' },
    { key: 'played_songs', label: 'What Was That Song?', icon: History, description: 'Guests look up what played, from their invitation.' },
    { key: 'guestbook_page', label: 'Guestbook', icon: MessageSquare, description: 'Message board for guests.' },
    { key: 'faqs', label: 'FAQ Page', icon: HelpCircle, description: 'Frequently Asked Questions page.' },
    { key: 'contact', label: 'Contact Module', icon: Mail, description: 'Direct enquiry form for guests and vendors.' },
    { key: 'language_switcher', label: 'Language Switcher', icon: Languages, description: 'Allow visitors to toggle website language.' },
    { key: 'footer', label: 'Footer Section', icon: Globe, description: 'Website footer with contact info.' },
];



export default function AdminModules() {
    const { contents, loading, isVisible, updateLocalContent } = useContent();
    const { searchQuery } = useSearch();
    const [statusFilter, setStatusFilter] = useState('all');

    const searchLower = (searchQuery || '').trim().toLowerCase();
    const visibleModules = MODULES.filter(m =>
        (!searchLower || `${m.label} ${m.description}`.toLowerCase().includes(searchLower))
        && (statusFilter === 'all' || (statusFilter === 'enabled') === isVisible(m.key)));

    const visibilityPayload = (key, visible) => ({ is_visible: visible, content: contents[key]?.content || {} });
    const targetsFor = (enabled) => MODULES.filter(m => isVisible(m.key) !== enabled);

    // Optimistic: the switches flip at once and flip back for any save that fails.
    const setAll = useAdminAction(async (enabled) => {
        const targets = targetsFor(enabled);
        targets.forEach(m => updateLocalContent(m.key, { is_visible: enabled }));
        const results = await Promise.allSettled(targets.map(m => contentService.update(m.key, visibilityPayload(m.key, enabled))));
        const failed = targets.filter((m, i) => results[i].status === 'rejected');
        failed.forEach(m => updateLocalContent(m.key, { is_visible: !enabled }));
        if (failed.length) throw Object.assign(new Error('Some modules failed'), { failed: failed.length });
        return targets.length;
    }, {
        key: () => 'bulk',
        confirm: (enabled) => {
            const count = targetsFor(enabled).length;
            return count ? `${enabled ? 'Enable' : 'Disable'} ${count} modules?` : null;
        },
        success: (count, enabled) => (count ? `All modules ${enabled ? 'enabled' : 'disabled'}` : null),
        error: (err) => (err.failed ? `Failed to update ${err.failed} modules` : 'Failed to update modules'),
    });

    const toggle = useAdminAction(async (key, currentStatus) => {
        updateLocalContent(key, { is_visible: !currentStatus });
        await contentService.update(key, visibilityPayload(key, !currentStatus));
    }, {
        success: (_, key, currentStatus) => `${MODULES.find(m => m.key === key)?.label} ${currentStatus ? 'disabled' : 'enabled'}`,
        error: 'Failed to update module',
        onError: (_, key, currentStatus) => updateLocalContent(key, { is_visible: currentStatus }),
    });

    if (loading) return <EmptyState loading rows={6} />;
    const enabledCount = MODULES.filter(m => isVisible(m.key)).length;

    return (
        <Page
          actions={[
            { id: 'enable-all', label: 'Enable All', icon: Eye, variant: 'secondary', action: setAll, args: [true] },
            { id: 'disable-all', label: 'Disable All', icon: EyeOff, action: setAll, args: [false] },
          ]}
          search="Search modules…"
          panel={{
            id: 'modules',
            title: 'Modules',
            icon: Layout,
            subtitle: `${enabledCount} of ${MODULES.length} shown on your website`,
            items: [
              { id: 'all', label: 'All modules', icon: Layout, count: MODULES.length },
              { id: 'enabled', label: 'Enabled', icon: Eye, count: enabledCount },
              { id: 'disabled', label: 'Disabled', icon: EyeOff, count: MODULES.length - enabledCount },
            ],
            activeId: statusFilter,
            onChange: setStatusFilter,
            footer: (
              <p className="text-xs text-tone-600 leading-relaxed">
                Disabling a module hides it from the website's navigation and its page. Its saved content stays safe
                and comes back when you enable it again.
              </p>
            ),
          }}
          hero={
            <AdminPageHero
              title="Module Management"
              description="Choose what your wedding website shows"
              breadcrumb="Modules"
            />
          }
        >

            <ul className="grid grid-cols-1 gap-x-10 @2xl:grid-cols-2">
                {visibleModules.map(module => {
                    const active = isVisible(module.key);

                    return (
                        <li key={module.key} className="flex items-center gap-3 border-b border-tone-100 py-3">
                            <module.icon className={`h-5 w-5 shrink-0 ${active ? 'text-accent' : 'text-tone-400'}`} aria-hidden="true" />
                            <div className="min-w-0 flex-1">
                                <h3 className={`text-sm font-semibold ${active ? 'text-ink' : 'text-tone-500'}`}>{module.label}</h3>
                                <p className="text-sm text-tone-500">{module.description}</p>
                            </div>
                            <ToggleButton
                                enabled={active}
                                onToggle={() => toggle.run(module.key, active)}
                                label={`Toggle ${module.label}`}
                            />
                        </li>
                    );
                })}
            </ul>
            {visibleModules.length === 0 && (
                <p className="py-8 text-center text-tone-500">No modules match your search or filter.</p>
            )}

        </Page>
    );
}
