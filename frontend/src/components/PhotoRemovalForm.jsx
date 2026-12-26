import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EyeOff } from 'lucide-react';
import { Button, Modal } from '@okjt/ui';
import { galleryService, getAssetUrl } from '../services/api';

const EMPTY = { relation: 'me', name: '', contact: '', reason: '' };

/**
 * "Remove this photo of me / my child" (plan §4.10), from the gallery's photo
 * viewer. Sending hides the photo at once; the couple then removes it or
 * puts it back within 14 days, and if they don't, it's removed.
 */
export default function PhotoRemovalForm({ photo, onClose, onHidden }) {
  const { t } = useTranslation();
  const [form, setForm] = useState(EMPTY);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);
  const field = (name) => ({ id: `removal-${name}`, className: 'input-field', value: form[name], onChange: (e) => { setForm({ ...form, [name]: e.target.value }); setError(null); } });

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      await galleryService.requestRemoval(photo.id, { ...form, name: form.name.trim(), contact: form.contact.trim() || null, reason: form.reason.trim() || null });
      setSent(true);
      onHidden();
    } catch (err) {
      setError(t(err.response?.status === 429 ? 'gallery.remove.too_many' : 'gallery.remove.failed'));
    }
    setSending(false);
  };

  return (
    <Modal
      open
      onClose={onClose}
      sheet
      maxWidth="md"
      title={t(sent ? 'gallery.remove.sent_title' : 'gallery.remove.title')}
      footer={sent
        ? <Button variant="secondary" onClick={onClose}>{t('gallery.remove.done')}</Button>
        : <Button type="submit" form="photo-removal" variant="secondary" icon={EyeOff} loading={sending} disabled={!form.name.trim()}>{t('gallery.remove.send')}</Button>}
    >
      {sent ? <p role="status" className="text-stone-700">{t('gallery.remove.sent')}</p> : (
        <form id="photo-removal" onSubmit={submit} className="space-y-5">
          <div className="flex items-start gap-4">
            <img src={getAssetUrl(photo.image_url)} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
            <p className="text-sm text-stone-600">{t('gallery.remove.text')}</p>
          </div>
          <fieldset>
            <legend className="input-label">{t('gallery.remove.who')}</legend>
            <div className="flex gap-6 text-sm text-stone-700">
              {['me', 'my_child'].map((relation) => (
                <label key={relation} className="flex min-h-8 cursor-pointer items-center gap-2">
                  <input type="radio" name="relation" className="h-5 w-5 accent-[#A67B5B]" checked={form.relation === relation} onChange={() => setForm({ ...form, relation })} />
                  {t(`gallery.remove.${relation}`)}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="removal-name" className="input-label">{t('gallery.remove.name')}</label>
            <input required maxLength={120} autoComplete="name" {...field('name')} />
          </div>
          <div>
            <label htmlFor="removal-contact" className="input-label">{t('gallery.remove.contact')}</label>
            <input maxLength={191} aria-describedby="removal-contact-hint" {...field('contact')} />
            <p id="removal-contact-hint" className="mt-2 text-sm text-stone-600">{t('gallery.remove.contact_hint')}</p>
          </div>
          <div>
            <label htmlFor="removal-reason" className="input-label">{t('gallery.remove.reason')}</label>
            <textarea rows={2} maxLength={1000} {...field('reason')} />
          </div>
          {error && <p role="alert" className="text-sm" style={{ color: '#DC2626' }}>{error}</p>}
        </form>
      )}
    </Modal>
  );
}
