import { Modal, Button, labelCase } from '@okjt/ui';
import { useState, useEffect } from 'react';
import { Mail, MessageCircle, Loader2, Save } from 'lucide-react';

export default function InvitationActionModal({ isOpen, onClose, guest, onSendEmail, onPrepareWhatsApp, onShareWhatsApp, onUpdateGuest }) {
    const [isSending, setIsSending] = useState(false);
    const [editData, setEditData] = useState({
        email: '',
        phone: ''
    });
    const [isEditing, setIsEditing] = useState(false);
    const [preparedWhatsApp, setPreparedWhatsApp] = useState(null);

    // Sync state when guest changes
    useEffect(() => {
        if (guest) {
            setEditData({
                email: guest.email || '',
                phone: guest.phone || ''
            });
            setIsEditing(false);
        }
        setPreparedWhatsApp(null);
    }, [guest]);

    if (!guest) return null;

    const handleSendEmail = async () => {
        if (!editData.email) return;
        setIsSending(true);
        try {
            await onSendEmail(guest);
            onClose();
        } finally {
            setIsSending(false);
        }
    };

    // WhatsApp is two clicks: the first renders/uploads the PDF, the second shares it.
    // Sharing a file needs a fresh user gesture, which the PDF render would outlast.
    const handleSendWhatsApp = async () => {
        if (!editData.phone) return;
        if (preparedWhatsApp) {
            await onShareWhatsApp(preparedWhatsApp);
            setPreparedWhatsApp(null);
            onClose();
            return;
        }
        setIsSending(true);
        try {
            setPreparedWhatsApp(await onPrepareWhatsApp(guest));
        } finally {
            setIsSending(false);
        }
    };

    const handleSaveEdit = async () => {
        await onUpdateGuest(guest, editData);
        setIsEditing(false);
    };

    return (
        <Modal
            open={isOpen}
            onClose={onClose}
            maxWidth="lg"
            title={`Invite ${guest.name}`}
            description={guest.rsvp_status !== 'pending' ? `They have answered: ${labelCase(guest.rsvp_status)}. Choose how to send it.` : 'Choose how to send it.'}
            footer={isSending ? (
                <p className="mr-auto flex items-center gap-2 text-sm font-medium text-accent">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing invitation...
                </p>
            ) : (
                <p className="mr-auto text-xs text-soft">Sending an invitation will mark this guest as "Invited" in the system.</p>
            )}
        >
            <div className="space-y-6">
                {/* Contact Info Card */}
                <div className="bg-tone-50 rounded-2xl p-6 border border-tone-100 relative group">
                    <div className="space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="text-accent bg-surface p-2 rounded-lg">
                                <Mail className="w-4 h-4" />
                            </div>
                            {isEditing ? (
                                <input 
                                    type="email" 
                                    value={editData.email}
                                    onChange={(e) => setEditData({...editData, email: e.target.value})}
                                    className="bg-surface border rounded px-2 py-1 text-sm w-full"
                                    placeholder="Enter email..."
                                />
                            ) : (
                                <span className="text-tone-700 font-medium">{guest.email || <span className="text-tone-300 italic">No email</span>}</span>
                            )}
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="text-green-600 bg-surface p-2 rounded-lg">
                                <MessageCircle className="w-4 h-4" />
                            </div>
                            {isEditing ? (
                                <input 
                                    type="text" 
                                    value={editData.phone}
                                    onChange={(e) => setEditData({...editData, phone: e.target.value})}
                                    className="bg-surface border rounded px-2 py-1 text-sm w-full"
                                    placeholder="Enter phone (e.g. 254...)"
                                />
                            ) : (
                                <span className="text-tone-700 font-medium">{guest.phone || <span className="text-tone-300 italic">No phone number</span>}</span>
                            )}
                        </div>
                    </div>
                    <Button edit
                        size="sm"
                        variant={isEditing ? 'secondary' : 'primary'}
                        icon={isEditing ? Save : null}
                        onClick={isEditing ? handleSaveEdit : () => setIsEditing(true)}
                        className="mt-4 sm:absolute sm:right-4 sm:top-4 sm:mt-0"
                    >
                        {isEditing ? 'Save' : 'Update Info'}
                    </Button>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-4">
                    <button 
                        onClick={handleSendEmail}
                        disabled={!editData.email || isSending}
                        className={`flex flex-col items-center gap-3 p-6 rounded-2xl border-2 transition-all group
                            ${!editData.email ? 'opacity-50 grayscale bg-tone-50 border-transparent cursor-not-allowed' : 
                            'bg-surface border-tone-100 hover:border-accent/30 hover:bg-accent/5'}
                        `}
                    >
                        <div className={`p-4 rounded-full transition-colors ${editData.email ? 'bg-tone-50 group-hover:bg-accent text-tone-400 group-hover:text-white' : 'bg-tone-200 text-white'}`}>
                            <Mail className="w-8 h-8" />
                        </div>
                        <div className="text-center">
                            <span className="block font-bold text-tone-800">Email Invite</span>
                            <span className="text-[11px] text-tone-500 font-medium tracking-tighter">Official & Formal</span>
                        </div>
                    </button>

                    <button 
                        onClick={handleSendWhatsApp}
                        disabled={!editData.phone || isSending}
                        className={`flex flex-col items-center gap-3 p-6 rounded-2xl border-2 transition-all group
                            ${!editData.phone ? 'opacity-50 grayscale bg-tone-50 border-transparent cursor-not-allowed' : 
                            'bg-surface border-tone-100 hover:border-green-100 hover:bg-green-50'}
                        `}
                    >
                        <div className={`p-4 rounded-full transition-colors ${editData.phone ? 'bg-tone-50 group-hover:bg-green-500 text-tone-400 group-hover:text-white' : 'bg-tone-200 text-white'}`}>
                            <MessageCircle className="w-8 h-8" />
                        </div>
                        <div className="text-center">
                            <span className="block font-bold text-tone-800">{preparedWhatsApp ? 'Share on WhatsApp' : 'WhatsApp Invite'}</span>
                            <span className="text-[11px] text-tone-500 font-medium tracking-tighter">{preparedWhatsApp ? 'PDF Ready — Tap to Send' : 'With PDF Card'}</span>
                        </div>
                    </button>
                </div>
            </div>
        </Modal>
    );
}
