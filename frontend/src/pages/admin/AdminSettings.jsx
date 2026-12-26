import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { twoFactorService } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSettings, useUpdateSettings } from '../../hooks/useApiHooks';
import { Save, RotateCcw, Shield, ShieldCheck, KeyRound, Copy, Settings, Info, Mail, Music, Globe, Lock, MapPin, Heart, MessageCircle, LayoutTemplate, Users, Megaphone, Plus, Trash2, Languages } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Spinner, Button, confirmAction, notifyError, notifySuccess } from '@okjt/ui';
import { useUnsavedChanges, UnsavedChangesStatus, AdminPageHero, AdminTextarea, AdminModal, EditableFieldset, useAdminAction, AdminInput } from '@okjt/dashboard';

import Page, { Block, PickRow } from '../../components/admin/Page';
import LocationPicker from '../../components/LocationPicker';
import { INVITATION_SECTIONS, resolveInvitationSections } from '../../utils/invitationSections';
import { DEFAULT_GUEST_NOTICES, resolveGuestNotices } from '../../utils/guestNotices';
import { DEFAULT_WHATSAPP_TEMPLATE, WHATSAPP_PLACEHOLDERS, renderWhatsAppMessage } from '../../utils/whatsappMessage';
import { siteUrl } from '../../utils/wedding';
import { registerPasskey, passkeysSupported } from '../../utils/passkeys';
import SiteLanguagesPicker from '../../components/admin/SiteLanguagesPicker';
import { DEFAULT_SITE_LANGUAGES, siteLanguages } from '../../config/languages';
import { useContent } from '../../context/ContentContext';

// Each section owns these settings keys (for the "unsaved changes" dots).
const settingSections = [
  {
    id: 'wedding',
    label: 'Wedding Details',
    icon: Heart,
    description: 'The couple’s names and the date, used everywhere.',
    keys: ['bride_name', 'groom_name', 'wedding_date'],
  },
  {
    id: 'general',
    label: 'General',
    icon: Globe,
    description: 'The RSVP form and your website’s address.',
    keys: ['rsvp_enabled', 'public_url'],
  },
  {
    id: 'guests',
    label: 'Guests',
    icon: Users,
    description: 'How many guests the list can hold.',
    keys: ['guest_limit'],
  },
  {
    id: 'venue',
    label: 'Venue Location',
    icon: MapPin,
    description: 'Where it is, for the site and invitations.',
    keys: ['venue_name', 'venue_address', 'venue_lat', 'venue_lng'],
  },
  {
    id: 'languages',
    label: 'Languages',
    icon: Languages,
    description: 'What guests can read your website in.',
    keys: ['site_languages'],
  },
  {
    id: 'security',
    label: 'Security',
    icon: Lock,
    description: 'Protect your account with two-factor authentication.',
    keys: [],
  },
  {
    id: 'invitation-page',
    label: 'Guest Invitation Page',
    icon: LayoutTemplate,
    description: 'Choose which parts of the guest invitation page are shown.',
    keys: ['invitation_sections'],
  },
  {
    id: 'guest-notices',
    label: 'Guest Notices',
    icon: Megaphone,
    description: 'Informational notes shown on the homepage hero and guest invitation.',
    keys: ['guest_notices'],
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp Message',
    icon: MessageCircle,
    description: 'The message pre-filled when sending invitations on WhatsApp.',
    keys: ['whatsapp_message_template'],
  },
  {
    id: 'notifications',
    label: 'Notifications',
    icon: Mail,
    description: 'Choose when and where you receive alerts.',
    keys: ['admin_email_notifications', 'admin_email'],
  },
  {
    id: 'features',
    label: 'Features',
    icon: Music,
    description: 'Toggle optional functionality like song request limits.',
    keys: ['song_request_limit_enabled'],
  },
];

export default function AdminSettings() {
  const [settings, setSettings] = useState({
    rsvp_enabled: false,
    admin_email_notifications: false,
    admin_email: '',
    public_url: '',
    song_request_limit_enabled: true,
    guest_limit: '',
    wedding_date: '',
    bride_name: '',
    groom_name: '',
    venue_name: '',
    venue_address: '',
    venue_lat: '',
    venue_lng: '',
    whatsapp_message_template: DEFAULT_WHATSAPP_TEMPLATE,
    invitation_sections: resolveInvitationSections(),
    guest_notices: DEFAULT_GUEST_NOTICES.map(n => ({ ...n })),
    site_languages: DEFAULT_SITE_LANGUAGES,
  });

  const { data: settingsData, isLoading } = useSettings();
  const updateSettingsMutation = useUpdateSettings();

  const { user, checkAuth } = useAuth();
  const [show2faModal, setShow2faModal] = useState(false);
  // Recovery codes just made (after turning 2FA on, or new ones): shown once.
  const [recoveryCodes, setRecoveryCodes] = useState(null);
  const [twoFactorData, setTwoFactorData] = useState(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [verifying2fa, setVerifying2fa] = useState(false);
  const [is2faEnabled, setIs2faEnabled] = useState(false);
  const [passkeys, setPasskeys] = useState([]);
  const [passkeyName, setPasskeyName] = useState('');
  const [savingPasskey, setSavingPasskey] = useState(false);

  useEffect(() => {
    if (user) {
        setIs2faEnabled(!!user.two_factor_confirmed_at);
    }
  }, [user]);

  useEffect(() => {
    if (!passkeysSupported()) return;
    let cancelled = false;
    api.get('/passkeys').then((res) => {
      if (!cancelled) setPasskeys(res.data || []);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [user?.id]);

  const handleAddPasskey = async (e) => {
    e.preventDefault();
    setSavingPasskey(true);
    try {
      const token = localStorage.getItem('auth_token');
      await registerPasskey(passkeyName || 'Passkey', token);
      const res = await api.get('/passkeys');
      setPasskeys(res.data || []);
      setPasskeyName('');
      notifySuccess('Passkey added');
    } catch (err) {
      notifyError(err.message || 'Could not add passkey');
    } finally {
      setSavingPasskey(false);
    }
  };

  const handleDeletePasskey = async (id) => {
    if (!(await confirmAction('Remove this passkey? You’ll need your password or another passkey to sign in.'))) return;
    try {
      await api.delete(`/passkeys/${id}`);
      setPasskeys((list) => list.filter((p) => p.id !== id));
      notifySuccess('Passkey removed');
    } catch {
      notifyError('Could not remove passkey');
    }
  };


  const { refreshSettings } = useContent();

  // Last saved values, to know when there are unsaved edits.
  const { dirty, markSaved, baseline } = useUnsavedChanges(settings);

  // One section at a time; the side panel switches between them (?section= deep-links).
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSection = settingSections.find(s => s.id === searchParams.get('section')) || settingSections[0];
  const showSection = (id) => setSearchParams((params) => {
    const next = new URLSearchParams(params);
    next.set('section', id);
    return next;
  }, { replace: true });
  const sectionDirty = (section) => !!baseline
    && section.keys.some(key => JSON.stringify(settings[key]) !== JSON.stringify(baseline[key]));

  const loadSettings = () => {
    if (settingsData) {
        const loaded = {
          rsvp_enabled: String(settingsData.rsvp_enabled) === 'true',
          admin_email_notifications: String(settingsData.admin_email_notifications) === 'true',
          admin_email: settingsData.admin_email || '',
          public_url: settingsData.public_url || '',
          song_request_limit_enabled: String(settingsData.song_request_limit_enabled) !== 'false',
          guest_limit: settingsData.guest_limit ? String(settingsData.guest_limit) : '',
          wedding_date: (settingsData.wedding_date || '').split('T')[0],
          bride_name: settingsData.bride_name || '',
          groom_name: settingsData.groom_name || '',
          venue_name: settingsData.venue_name || '',
          venue_address: settingsData.venue_address || '',
          venue_lat: settingsData.venue_lat || '',
          venue_lng: settingsData.venue_lng || '',
          whatsapp_message_template: settingsData.whatsapp_message_template || DEFAULT_WHATSAPP_TEMPLATE,
          invitation_sections: resolveInvitationSections(settingsData.invitation_sections),
          guest_notices: resolveGuestNotices(settingsData.guest_notices),
          site_languages: siteLanguages(settingsData.site_languages),
        };
        setSettings(loaded);
        markSaved(loaded);
    }
  };

  useEffect(loadSettings, [settingsData, markSaved]);

  const handleDiscard = () => {
    loadSettings();
    toast('Unsaved changes discarded');
  };

  const updateNotice = (index, patch) =>
    setSettings(s => ({ ...s, guest_notices: s.guest_notices.map((n, i) => (i === index ? { ...n, ...patch } : n)) }));
  const addNotice = () =>
    setSettings(s => ({
      ...s,
      guest_notices: [...s.guest_notices, { id: `custom_${Date.now().toString(36)}`, icon: 'info', enabled: true, text: '' }],
    }));
  const removeNotice = (index) =>
    setSettings(s => ({ ...s, guest_notices: s.guest_notices.filter((_, i) => i !== index) }));
  const resetNotices = () =>
    setSettings(s => ({ ...s, guest_notices: DEFAULT_GUEST_NOTICES.map(n => ({ ...n })) }));

  const saveSettings = useAdminAction(() => updateSettingsMutation.mutateAsync({
    ...settings,
    rsvp_enabled: String(settings.rsvp_enabled),
    admin_email_notifications: String(settings.admin_email_notifications),
    song_request_limit_enabled: String(settings.song_request_limit_enabled),
  }), {
    key: () => 'save',
    success: 'System settings saved successfully',
    error: 'Failed to save settings',
    onSuccess: () => {
      markSaved(settings);
      refreshSettings?.(); // the language menu and CMS read the public settings
    },
  });
  const handleSave = (e) => {
    e.preventDefault();
    saveSettings.run();
  };

  const handle2faToggle = async () => {
    if (is2faEnabled) {
        if (await confirmAction('Are you sure you want to disable Two-Factor Authentication?')) {
            try {
                await twoFactorService.disable();
                await checkAuth();
                notifySuccess('2FA disabled');
            } catch {
                notifyError('Failed to disable 2FA');
            }
        }
    } else {
        setVerifying2fa(true);
        try {
            const res = await twoFactorService.setup();
            setTwoFactorData(res.data);
            setShow2faModal(true);
        } catch {
            notifyError('Failed to initiate 2FA setup');
        }
        setVerifying2fa(false);
    }
  };

  const handleConfirm2fa = async (e) => {
    e.preventDefault();
    setVerifying2fa(true);
    try {
        const res = await twoFactorService.confirm(verificationCode);
        await checkAuth();
        setShow2faModal(false);
        setVerificationCode('');
        notifySuccess('Two-factor authentication enabled successfully!');
        setRecoveryCodes(res.data?.recovery_codes ?? null);
    } catch (e) {
        notifyError(e.response?.data?.message || 'Invalid verification code');
    }
    setVerifying2fa(false);
  };

  const handleNewRecoveryCodes = async () => {
    if (!(await confirmAction('Make new recovery codes? Your old ones will stop working.'))) return;
    try {
        const res = await twoFactorService.newRecoveryCodes();
        setRecoveryCodes(res.data?.recovery_codes ?? []);
    } catch {
        notifyError('Failed to make new recovery codes');
    }
  };

  const copyRecoveryCodes = async () => {
    try {
        await navigator.clipboard.writeText((recoveryCodes ?? []).join('\n'));
        notifySuccess('Recovery codes copied');
    } catch {
        notifyError('Could not copy — select them and copy by hand');
    }
  };

  if (isLoading) return <div className="text-center py-8"><Spinner size="lg" /></div>;

  return (
    <>
    <UnsavedChangesStatus dirty={dirty} />
    <Page
      card={{ title: activeSection.label, description: activeSection.description }}
      actions={[
        {
          // The toolbar is the one place to save.
          id: 'save-settings',
          label: saveSettings.pending ? 'Saving...' : 'Save Changes',
          icon: Save,
          variant: 'secondary',
          action: saveSettings,
          disabled: !dirty,
        },
        {
          id: 'discard-settings',
          label: 'Discard Changes',
          icon: RotateCcw,
          onClick: handleDiscard,
          disabled: saveSettings.pending || !dirty,
        },
      ]}
      panel={{
        title: 'Settings',
        icon: Info,
        subtitle: dirty ? 'A dot marks unsaved edits. Save keeps them all.' : undefined,
        items: settingSections.map(({ id, label, icon, ...section }) => ({ id, label, icon, dot: sectionDirty(section) })),
        activeId: activeSection.id,
        onChange: showSection,
      }}
      hero={
        <AdminPageHero
          title="Settings"
          description="Your wedding’s details, and how the site works"
          breadcrumb="Settings"
        />
      }
    >
          <form onSubmit={handleSave} className="space-y-4">
          {/* Viewers: read-only, except their own account security */}
          <EditableFieldset allow={activeSection.id === 'security'} className="block space-y-4">
            {/* Wedding Details — single source of truth for date, names & venue */}
            {activeSection.id === 'wedding' && (
            <div>
              <div className="space-y-5">
                <div className="grid grid-cols-1 @xl:grid-cols-2 gap-4">
                  <AdminInput
                    label="Bride's Name"
                    type="text"
                    placeholder="e.g. Amina"
                    value={settings.bride_name}
                    onChange={(e) => setSettings({ ...settings, bride_name: e.target.value })}
                  />
                  <AdminInput
                    label="Groom's Name"
                    type="text"
                    placeholder="e.g. Tom"
                    value={settings.groom_name}
                    onChange={(e) => setSettings({ ...settings, groom_name: e.target.value })}
                  />
                </div>
                <div>
                  <AdminInput
                    label="Wedding Date"
                    type="date"
                    value={settings.wedding_date}
                    onChange={(e) => setSettings({ ...settings, wedding_date: e.target.value })}
                  />
                  <p className="mt-1.5 text-sm text-tone-500">Shown everywhere, formatted automatically for each language.</p>
                </div>
              </div>
            </div>
            )}

            {/* General */}
            {activeSection.id === 'general' && (
            <div>
              <div className="space-y-5">
                <Toggle
                  id="rsvpToggle"
                  checked={settings.rsvp_enabled}
                  onChange={(checked) => setSettings({ ...settings, rsvp_enabled: checked })}
                  label="Enable Public RSVP Form"
                  hint="Let guests submit or update their RSVP from the public site."
                />

                <div className="pt-5 border-t border-tone-200">
                  <AdminInput
                    label="Public App URL"
                    type="url"
                    placeholder="https://your-own-domain.com (optional)"
                    value={settings.public_url}
                    onChange={(e) => setSettings({ ...settings, public_url: e.target.value })}
                  />
                  <p className="mt-1.5 text-sm text-tone-500">Used for absolute links in generated PDFs and emails.</p>
                </div>
              </div>
            </div>
            )}

            {/* Guests */}
            {activeSection.id === 'guests' && (
            <div>
              <AdminInput
                label="Guest Limit"
                type="number"
                min="0"
                step="1"
                placeholder="No limit"
                value={settings.guest_limit}
                onChange={(e) => setSettings({ ...settings, guest_limit: e.target.value })}
              />
              <p className="mt-1.5 text-sm text-tone-500">
                The most guests the list can hold — plus-ones count as guests. Once it's reached, no more guests can be added, imported or restored. Leave empty (or 0) for no limit.
              </p>
            </div>
            )}

            {/* Venue Location */}
            {activeSection.id === 'venue' && (
            <div>
              <div className="space-y-5">
                <div className="grid grid-cols-1 @xl:grid-cols-2 gap-4">
                  <AdminInput
                    label="Venue Name"
                    type="text"
                    placeholder="e.g. Rosewood Manor"
                    value={settings.venue_name}
                    onChange={(e) => setSettings({ ...settings, venue_name: e.target.value })}
                  />
                  <AdminInput
                    label="Venue Address"
                    type="text"
                    placeholder="e.g. Karen, Nairobi"
                    value={settings.venue_address}
                    onChange={(e) => setSettings({ ...settings, venue_address: e.target.value })}
                  />
                </div>
                <div className="pt-5 border-t border-tone-200">
                  <label className="block text-sm font-medium text-tone-600 mb-2">Map Coordinates</label>
                  <LocationPicker
                    lat={settings.venue_lat}
                    lng={settings.venue_lng}
                    onChange={(lat, lng) => setSettings({ ...settings, venue_lat: lat, venue_lng: lng })}
                  />
                </div>
              </div>
            </div>
            )}

            {/* Security */}
            {activeSection.id === 'security' && (
            <div>
              <Block
                title="Two-Factor Authentication"
                actions={(
                  <Button variant={is2faEnabled ? 'danger' : 'secondary'} icon={is2faEnabled ? undefined : ShieldCheck} onClick={handle2faToggle} loading={verifying2fa}>
                    {is2faEnabled ? 'Turn off' : 'Turn on'}
                  </Button>
                )}
              >
                <p className="text-sm text-tone-500">
                  {is2faEnabled ? 'On. Signing in asks for a code from your phone.' : 'Off. Turn it on to be asked for a code from your phone when you sign in.'}
                </p>
              </Block>

              {is2faEnabled && (
                <Block title="Recovery Codes" actions={<Button icon={KeyRound} onClick={handleNewRecoveryCodes}>New recovery codes</Button>}>
                  <p className="text-sm text-tone-500">Sign in with one if you lose your phone. Each works once.</p>
                </Block>
              )}

              {passkeysSupported() && (
                <Block title="Passkeys">
                  <p className="mb-3 text-sm text-tone-500">Sign in with Touch ID, Face ID, Windows Hello or a security key, without a password.</p>
                  {passkeys.length > 0 && (
                    <ul className="mb-3 divide-y divide-tone-100">
                      {passkeys.map((pk) => (
                        <PickRow key={pk.id} title={pk.name} trailing={<Button size="sm" variant="danger" onClick={() => handleDeletePasskey(pk.id)}>Remove</Button>} />
                      ))}
                    </ul>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="flex-1">
                    <AdminInput
                      form="add-passkey"
                      aria-label="Name of the passkey"
                      value={passkeyName}
                      onChange={(e) => setPasskeyName(e.target.value)}
                      placeholder="Name (e.g. My laptop)"
                    />
                    </div>
                    <Button type="submit" form="add-passkey" icon={Plus} loading={savingPasskey}>
                      Add passkey
                    </Button>
                  </div>
                </Block>
              )}
            </div>
            )}

            {/* Notifications */}
            {activeSection.id === 'notifications' && (
            <div>
              <div className="space-y-5">
                <Toggle
                  id="emailNotif"
                  checked={settings.admin_email_notifications}
                  onChange={(checked) => setSettings({ ...settings, admin_email_notifications: checked })}
                  label="Email me when a guest RSVPs"
                />

                {settings.admin_email_notifications && (
                  <div className="ml-8 space-y-2 animate-in slide-in-from-top-2 duration-200">
                    <label className="block text-xs font-bold text-tone-500">Notification Email Recipient</label>
                    <AdminInput
                      type="email"
                      placeholder="your-email@example.com"
                      value={settings.admin_email}
                      onChange={(e) => setSettings({ ...settings, admin_email: e.target.value })}
                    />
                  </div>
                )}
              </div>
            </div>
            )}

            {/* Guest invitation page sections */}
            {activeSection.id === 'invitation-page' && (
            <div>
              <div className="mb-4 flex gap-4 text-sm">
                <button type="button" className="text-accent hover:underline" onClick={() => setSettings(s => ({ ...s, invitation_sections: Object.fromEntries(INVITATION_SECTIONS.map(x => [x.id, true])) }))}>Show all</button>
                <button type="button" className="text-tone-500 hover:underline" onClick={() => setSettings(s => ({ ...s, invitation_sections: Object.fromEntries(INVITATION_SECTIONS.map(x => [x.id, false])) }))}>Hide all</button>
              </div>
              <div className="grid grid-cols-1 @xl:grid-cols-2 gap-4">
                {INVITATION_SECTIONS.map(section => (
                  <Toggle
                    key={section.id}
                    id={`inv-section-${section.id}`}
                    checked={settings.invitation_sections[section.id]}
                    onChange={(checked) => setSettings(s => ({ ...s, invitation_sections: { ...s.invitation_sections, [section.id]: checked } }))}
                    label={section.label}
                    hint={section.hint}
                  />
                ))}
              </div>
            </div>
            )}

            {/* Guest notices */}
            {activeSection.id === 'languages' && (
            <div>
              <SiteLanguagesPicker
                value={settings.site_languages}
                onChange={(site_languages) => setSettings(s => ({ ...s, site_languages: siteLanguages(site_languages) }))}
              />
            </div>
            )}

            {activeSection.id === 'guest-notices' && (
            <div>
              <div className="space-y-3">
                {settings.guest_notices.map((notice, index) => {
                  const isDefault = DEFAULT_GUEST_NOTICES.some(d => d.id === notice.id);
                  return (
                    <div key={notice.id} className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        id={`guest-notice-${notice.id}`}
                        checked={notice.enabled !== false}
                        onChange={(e) => updateNotice(index, { enabled: e.target.checked })}
                        className="w-5 h-5 flex-shrink-0 text-accent rounded focus:ring-accent border-tone-300"
                        aria-label={`Show "${notice.text || 'notice'}"`}
                      />
                      <div className="flex-1 min-w-0">
                        <AdminInput
                          type="text"
                          placeholder="e.g. Black tie optional"
                          value={notice.text || ''}
                          onChange={(e) => updateNotice(index, { text: e.target.value })}
                          aria-label={isDefault ? 'Notice text' : 'Custom notice text'}
                        />
                      </div>
                      {!isDefault && (
                        <button
                          type="button"
                          onClick={() => removeNotice(index)}
                          className="shrink-0 rounded-full p-2 text-tone-500 transition-colors hover:bg-contrast/5 hover:text-red-600"
                          aria-label="Remove notice"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={addNotice}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
                  >
                    <Plus className="w-4 h-4" />
                    Add notice
                  </button>
                  <button
                    type="button"
                    onClick={resetNotices}
                    className="text-xs text-tone-500 hover:underline"
                  >
                    Reset to defaults
                  </button>
                </div>
                <p className="text-xs text-tone-400">
                  Shown as small pills above a “Good to know” toggle. Disabling every notice hides the widget entirely.
                </p>
              </div>
            </div>
            )}

            {/* WhatsApp message */}
            {activeSection.id === 'whatsapp' && (
            <div>
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {WHATSAPP_PLACEHOLDERS.map(p => (
                    <button
                      key={p.key}
                      type="button"
                      title={p.label}
                      onClick={() => setSettings(s => ({ ...s, whatsapp_message_template: `${s.whatsapp_message_template}${p.key}` }))}
                      className="rounded-full border border-tone-200 px-2.5 py-1 font-mono text-xs text-tone-700 transition-colors hover:border-accent"
                    >
                      {p.key}
                    </button>
                  ))}
                </div>
                <AdminTextarea
                  rows={10}
                  value={settings.whatsapp_message_template}
                  onChange={(e) => setSettings({ ...settings, whatsapp_message_template: e.target.value })}
                  aria-label="WhatsApp message template"
                />
                <p className="text-xs text-tone-500">
                  Tap a placeholder to add it. Use *text* for bold. Lines with {'{pdf_link}'} are left out when the PDF is attached by hand.
                </p>
                <div>
                  <p className="text-xs font-bold text-tone-500 mb-1">Preview</p>
                  <div className="whitespace-pre-wrap text-sm bg-[#DCF8C6] text-[#1f2c1a] rounded-xl p-3 break-words">
                    {renderWhatsAppMessage(settings.whatsapp_message_template, {
                      name: 'Jane Doe',
                      code: 'ABC123',
                      invite_link: `${siteUrl()}/invitation/ABC123`,
                      pdf_link: `${window.location.origin}/storage/invitations/jane-doe.pdf`,
                      couple: `${settings.bride_name || 'Bride'} & ${settings.groom_name || 'Groom'}`,
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, whatsapp_message_template: DEFAULT_WHATSAPP_TEMPLATE })}
                  className="text-xs text-accent hover:underline"
                >
                  Reset to default message
                </button>
              </div>
            </div>
            )}

            {/* Features */}
            {activeSection.id === 'features' && (
            <div>
              <Toggle
                id="songLimitToggle"
                checked={settings.song_request_limit_enabled}
                onChange={(checked) => setSettings({ ...settings, song_request_limit_enabled: checked })}
                label="Limit Public Song Requests"
                hint="Guests can submit up to 5 song requests per hour."
              />
            </div>
            )}

          </EditableFieldset>
          </form>
          {/* The passkey fields above belong to this one: a form can't sit inside another. */}
          <form id="add-passkey" onSubmit={handleAddPasskey} />

      <AdminModal isOpen={show2faModal && !!twoFactorData} onClose={() => setShow2faModal(false)} title="Setup Two-Factor Authentication" size="md">
        <form onSubmit={handleConfirm2fa} className="space-y-6">
          <div className="text-center space-y-4">
            <p className="text-sm text-tone-600">
              Scan this QR code with your authenticator app (e.g., Google Authenticator, Authy).
            </p>
            <div className="inline-block p-4 bg-white border border-tone-200 rounded-2xl"
              dangerouslySetInnerHTML={{ __html: twoFactorData?.qr_code_svg }}
            />
            <div className="text-xs font-mono bg-tone-100 p-2 rounded select-all">
              {twoFactorData?.secret}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-tone-500">Verification Code</label>
            <AdminInput
              type="text"
              placeholder="000000"
              maxLength={6}
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value)}
              required
              className="text-center text-2xl tracking-[0.5em] font-medium"
            />
          </div>

          <Button
            type="submit"
            variant="secondary"
            icon={ShieldCheck}
            fullWidth
            loading={verifying2fa}
          >
            {verifying2fa ? 'Verifying...' : 'Complete Setup'}
          </Button>
        </form>
      </AdminModal>

      <AdminModal isOpen={!!recoveryCodes} onClose={() => setRecoveryCodes(null)} title="Save your recovery codes" size="md">
        <div className="space-y-6">
          <p className="text-sm text-tone-600">
            If you lose your phone, sign in with one of these instead of a code from the app. Each works once.
            Keep them somewhere safe: they won't be shown again.
          </p>
          <ul className="grid grid-cols-2 gap-2 text-xs font-mono bg-tone-100 p-3 rounded select-all">
            {(recoveryCodes ?? []).map((code) => <li key={code}>{code}</li>)}
          </ul>
          <div className="flex gap-3">
            <Button variant="primary" icon={Copy} onClick={copyRecoveryCodes} fullWidth>Copy</Button>
            <Button variant="secondary" onClick={() => setRecoveryCodes(null)} fullWidth>Done</Button>
          </div>
        </div>
      </AdminModal>
    </Page>
    </>
  );
}

function Toggle({ id, checked, onChange, label, hint }) {
  return (
    <div className="flex items-start gap-3">
      <input
        type="checkbox"
        id={id}
        className="w-5 h-5 mt-0.5 text-accent rounded focus:ring-accent border-tone-300"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <div>
        <label htmlFor={id} className="text-sm font-medium text-tone-700 cursor-pointer">{label}</label>
        {hint && <p className="text-xs text-tone-500 mt-0.5">{hint}</p>}
      </div>
    </div>
  );
}
