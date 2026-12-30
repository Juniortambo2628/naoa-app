import { Modal, Button, confirmAction, notifyError } from '@okjt/ui';
import { AdminPageHero, AdminInput, AdminTextarea, EditableFieldset, useAdminAction, useUnsavedChanges, UnsavedChangesStatus } from '@okjt/dashboard';
import { useState, useEffect } from 'react';
import { Mail, Send, CheckCircle, Clock, Save, Gift } from 'lucide-react';
import { invitationService, settingService, guestService, contentService } from '../../services/api';
import Page, { PickRow } from '../../components/admin/Page';
import InvitationCanvas from '../../components/admin/InvitationCanvas';
import { getWeddingInfo } from '../../utils/weddingInfo';
import { normalizePages } from '../../utils/invitationPages';


const mockGuest = {
    name: "John Doe",
    unique_code: "WED-8723",
    table: { name: "Table 5" }
};

const TEMPLATES = [
  { id: 'invitation', label: 'Invitation Email', icon: Mail, description: 'Sent with the digital invitation',
    keys: ['email_invitation_subject', 'email_invitation_message'] },
  { id: 'rsvp', label: 'RSVP Confirmation', icon: CheckCircle, description: 'Sent when a guest replies',
    keys: ['email_rsvp_subject', 'email_rsvp_attending_message', 'email_rsvp_declined_message'] },
  { id: 'gift', label: 'Gift Thank You', icon: Gift, description: 'Sent when a guest reserves a gift',
    keys: ['email_gift_subject', 'email_gift_message'] },
];

const PREVIEWS = [
  { id: 'invitation', label: 'Digital RSVP Invitation', icon: Mail, hint: 'With the guest’s own RSVP link and QR code' },
  { id: 'save_the_date', label: 'Save the Date', icon: Clock, hint: 'The date and the place, before the invitation' },
];

export default function AdminEmails() {
  const [activeTab, setActiveTab] = useState('compose'); // compose, or one of the TEMPLATES
  const [showPreview, setShowPreview] = useState(false);
  const [design, setDesign] = useState(null);
  const [invitationDesign, setInvitationDesign] = useState(null);
  const [saveTheDateDesign, setSaveTheDateDesign] = useState(null);
  const [previewType, setPreviewType] = useState('invitation'); // invitation or save_the_date
  const [weddingInfo, setWeddingInfo] = useState(null);
  const [emailSettings, setEmailSettings] = useState({
    email_invitation_subject: '',
    email_invitation_message: '',
    email_rsvp_subject: '',
    email_rsvp_attending_message: '',
    email_rsvp_declined_message: '',
    email_gift_subject: '',
    email_gift_message: '',
  });
  const { dirty, markSaved, baseline } = useUnsavedChanges(emailSettings);
  const templateDirty = (id) => !!baseline && TEMPLATES.find((t) => t.id === id).keys
    .some((key) => emailSettings[key] !== baseline[key]);

  const bulkSend = useAdminAction(async () => {
    // Fetch the current guest list to find pending primary guests with an email
    // (the send method handles their plus-ones).
    const guestsRes = await guestService.getAll();
    const allGuests = guestsRes.data.data || guestsRes.data;
    const pendingGuests = allGuests.filter(g => g.rsvp_status === 'pending' && g.email && !g.parent_guest_id);

    if (pendingGuests.length === 0) {
      notifyError('No pending primary guests with email addresses found.');
      return null;
    }
    if (!await confirmAction(`Found ${pendingGuests.length} primary guests to invite. Proceed?`)) return null;

    const res = await invitationService.sendBulk(pendingGuests.map(g => g.id));
    return res.data;
  }, {
    key: () => 'bulk-send',
    confirm: 'Send digital invitations to all guests with pending RSVPs and valid email addresses?',
    success: (result) => result && `Successfully queued ${result.sent_count} invitations! ${result.error_count > 0 ? `${result.error_count} failed.` : ''}`,
    error: 'Failed to send bulk invitations',
  });
  const handleBulkSend = bulkSend.run;
  const loading = bulkSend.pending;

  const saveTemplates = useAdminAction(() => settingService.update(emailSettings), {
    key: () => 'save',
    success: 'Email templates saved successfully!',
    error: 'Failed to save email templates',
    onSuccess: () => markSaved(emailSettings),
  });
  const handleSaveSettings = (e) => {
    e?.preventDefault();
    saveTemplates.run();
  };
  const savingSettings = saveTemplates.pending;

  useEffect(() => {
    const loadData = async () => {
        try {
            const [res, contentRes] = await Promise.all([
                settingService.getAll(),
                contentService.getAll().catch(() => ({ data: {} })),
            ]);
            setWeddingInfo(getWeddingInfo(res.data, contentRes.data));

            // Load Invitation Design
            if (res.data.invitation_theme) {
                let loaded = res.data.invitation_theme;
                if (typeof loaded === 'string') loaded = JSON.parse(loaded);
                if (loaded.title && typeof loaded.title === 'string') {
                     loaded.content = { en: { title: loaded.title, message: loaded.message } };
                }
                setInvitationDesign(loaded);
                setDesign(loaded); // Default active design
            }

            // Load Save the Date Design
            if (res.data.save_the_date_theme) {
                let loaded = res.data.save_the_date_theme;
                if (typeof loaded === 'string') loaded = JSON.parse(loaded);
                if (loaded.title && typeof loaded.title === 'string') {
                     loaded.content = { en: { title: loaded.title, message: loaded.message } };
                }
                setSaveTheDateDesign(loaded);
            }

            // Load Email Settings
            const loadedEmailSettings = {
                email_invitation_subject: res.data.email_invitation_subject || '',
                email_invitation_message: res.data.email_invitation_message || '',
                email_rsvp_subject: res.data.email_rsvp_subject || '',
                email_rsvp_attending_message: res.data.email_rsvp_attending_message || '',
                email_rsvp_declined_message: res.data.email_rsvp_declined_message || '',
                email_gift_subject: res.data.email_gift_subject || '',
                email_gift_message: res.data.email_gift_message || '',
            };
            setEmailSettings(loadedEmailSettings);
            markSaved(loadedEmailSettings);
        } catch (e) {
            console.error("Failed to load settings", e);
        }
    };
    loadData();
  }, [markSaved]);

  return (
    <>
    <UnsavedChangesStatus dirty={dirty} />
    <Page
      card={{ description: activeTab === 'compose' ? 'Look at each email before it goes out. “Send to all pending” emails every guest who hasn’t replied yet and has an email address.' : TEMPLATES.find((t) => t.id === activeTab)?.description }}
      actions={[
        activeTab === 'compose'
          ? {
              id: 'bulk-send',
              label: 'Send to All Pending',
              icon: Send,
              variant: 'secondary',
              onClick: handleBulkSend,
              disabled: loading,
            }
          : {
              id: 'save-templates',
              label: 'Save Templates',
              icon: Save,
              variant: 'secondary',
              onClick: handleSaveSettings,
              disabled: savingSettings || !dirty,
            },
      ]}
      panel={{
        namesOnly: true,
        id: 'emails',
        title: 'Emails',
        icon: Mail,
        items: [
          { id: 'compose', label: 'Send Invitations', icon: Send, description: 'Preview and send to pending guests' },
          ...TEMPLATES.map(({ keys: _keys, ...t }) => ({ ...t, group: 'Templates', dot: templateDirty(t.id) })),
        ],
        activeId: activeTab,
        onChange: setActiveTab,
        footer: activeTab !== 'compose' && (
          <p className="text-xs text-tone-600 leading-relaxed">
            Save Templates saves all three emails. Every email starts with "Dear [Guest Name]".
          </p>
        ),
      }}
      hero={
        <AdminPageHero
          title="Email Management"
          description="Send invitations, and edit the emails guests receive"
          breadcrumb="Emails"
        />
      }
    >
      <div>
      {activeTab === 'compose' ? (
        <ul className="divide-y divide-tone-100">
          {PREVIEWS.map((p) => (
            <PickRow
              key={p.id}
              title={p.label}
              leading={<p.icon className="mt-1 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />}
              trailing={(
                <Button
                  size="sm"
                  aria-label={`Preview ${p.label}`}
                  onClick={() => {
                    setPreviewType(p.id);
                    setDesign(p.id === 'invitation' ? invitationDesign : saveTheDateDesign);
                    setShowPreview(true);
                  }}
                >
                  Preview
                </Button>
              )}
            >
              <p className="text-sm text-tone-500">{p.hint}</p>
            </PickRow>
          ))}
        </ul>
      ) : (
        <form onSubmit={handleSaveSettings} >
          <EditableFieldset className="block space-y-6">
            {/* Only the template picked in the side panel */}
            {activeTab === 'invitation' && (
                <div className="space-y-4">
                    <AdminInput 
                        label="Subject Line"
                        value={emailSettings.email_invitation_subject}
                        onChange={(e) => setEmailSettings({...emailSettings, email_invitation_subject: e.target.value})}
                    />
                    <div>
                        <AdminTextarea 
                            label="Message Body"
                            rows={4}
                            value={emailSettings.email_invitation_message}
                            onChange={(e) => setEmailSettings({...emailSettings, email_invitation_message: e.target.value})}
                        />
                        <p className="mt-1 text-xs text-tone-500">Every email starts with “Dear [Guest Name]”; you don’t need to write it.</p>
                    </div>
                </div>
            )}

            {activeTab === 'rsvp' && (
                <div className="space-y-4">
                    <AdminInput 
                        label="Subject Line"
                        value={emailSettings.email_rsvp_subject}
                        onChange={(e) => setEmailSettings({...emailSettings, email_rsvp_subject: e.target.value})}
                    />
                    <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
                        <AdminTextarea 
                            label="When Attending"
                            rows={4}
                            value={emailSettings.email_rsvp_attending_message}
                            onChange={(e) => setEmailSettings({...emailSettings, email_rsvp_attending_message: e.target.value})}
                        />
                        <AdminTextarea 
                            label="When Declined"
                            rows={4}
                            value={emailSettings.email_rsvp_declined_message}
                            onChange={(e) => setEmailSettings({...emailSettings, email_rsvp_declined_message: e.target.value})}
                        />
                    </div>
                </div>
            )}

            {activeTab === 'gift' && (
                <div className="space-y-4">
                    <AdminInput 
                        label="Subject Line"
                        value={emailSettings.email_gift_subject}
                        onChange={(e) => setEmailSettings({...emailSettings, email_gift_subject: e.target.value})}
                    />
                    <AdminTextarea 
                        label="Message Body"
                        rows={4}
                        value={emailSettings.email_gift_message}
                        onChange={(e) => setEmailSettings({...emailSettings, email_gift_message: e.target.value})}
                    />
                </div>
            )}
          </EditableFieldset>
        </form>
      )}

      {/* Preview Modal */}
      <Modal
        open={!!(showPreview && design)}
        onClose={() => setShowPreview(false)}
        maxWidth="4xl"
        title={previewType === 'invitation' ? 'Digital invitation preview' : 'Save the date preview'}
        description="With sample details, for John Doe."
      >
        {design && (
          <div className="flex flex-wrap items-start justify-center gap-6">
            {normalizePages(design).map((pageDesign, idx) => (
              <div key={pageDesign.id || idx} className="rounded border border-line bg-white p-2 [zoom:0.62] sm:[zoom:0.9]">
                <InvitationCanvas
                  design={pageDesign}
                  mode="preview"
                  guest={mockGuest}
                  weddingSettings={weddingInfo}
                />
              </div>
            ))}
          </div>
        )}
      </Modal>
      </div>
    </Page>
    </>
  );
}
