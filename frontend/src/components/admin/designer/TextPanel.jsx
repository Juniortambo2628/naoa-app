import { useEffect } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, SegmentedControl } from '@okjt/ui';
import { TextTools } from './ItemTools';

const PLACEHOLDERS = [
  { tag: '{{name}}', label: 'Name', title: "Insert the guest's name" },
  { tag: '{{code}}', label: 'Code', title: "Insert the guest's RSVP code" },
  { tag: '{{table}}', label: 'Table', title: "Insert the guest's table" },
];

const MISSING = {
  title: { id: 'title_1', textKey: 'title', x: 25, y: 180, width: 450, height: 120, fontStyle: 'cursive', fontSize: 52, zIndex: 50 },
  message: { id: 'message_1', textKey: 'message', x: 25, y: 320, width: 450, height: 160, fontStyle: 'serif', fontSize: 17, letterSpacing: 0, zIndex: 25 },
};

const inputClass = 'w-full rounded-xl border border-contrast/20 bg-contrast/5 px-3 py-2.5 text-sm text-ink placeholder:text-tone-500 outline-none focus:border-accent focus:ring-2 focus:ring-accent/20';

/**
 * The card's words, in the order they read, one language at a time. The words
 * picked here or on the card show how they look right under them.
 */
export default function TextPanel({
  design, languages, editorLang, setEditorLang, selectedItemId, setSelectedItemId,
  updateDesign, updateContent, insertPlaceholder, titleRef, messageRef, addItem, onAddElement, deleteItem, onItemChange,
}) {
  const texts = design.items.filter((i) => i.type === 'text');
  const find = (key) => texts.find((i) => i.textKey === key);
  const custom = texts.filter((i) => i.textKey !== 'title' && i.textKey !== 'message').sort((a, b) => (a.y || 0) - (b.y || 0));
  const words = design.content?.[editorLang] || {};

  useEffect(() => {
    if (selectedItemId) document.getElementById(`words-${selectedItemId}`)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [selectedItemId]);

  const tools = (item) => item && item.id === selectedItemId && (
    <TextTools item={item} accentColor={design.accentColor} onChange={(changes) => onItemChange(item.id, changes)} />
  );
  const placeholders = (field, tags) => (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs text-tone-500">Insert</span>
      {tags.map((p) => <Button key={p.tag} size="sm" title={p.title} onClick={() => insertPlaceholder(field, p.tag)}>{p.label}</Button>)}
    </div>
  );
  const missing = (key) => !find(key) && (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-tone-600">Not on the card.</span>
      <Button size="sm" icon={Plus} onClick={() => addItem('text', MISSING[key])}>Put Back</Button>
    </div>
  );

  return (
    <div className="space-y-7">
      {languages.length > 1 && (
        <SegmentedControl
          sliding fullWidth size="sm" aria-label="Editing language"
          options={languages.map((lang) => ({ value: lang.code, label: lang.label }))}
          value={editorLang}
          onChange={(code) => { setEditorLang(code); updateDesign('editorLang', code); }}
        />
      )}

      <div className="space-y-3" id={`words-${find('title')?.id}`}>
        <div className="space-y-2">
          <label htmlFor="card-title" className="block text-sm font-semibold text-ink">Names</label>
          <input
            id="card-title" ref={titleRef} className={inputClass} value={words.title || ''} placeholder="Faith & Ian"
            onChange={(e) => updateContent(editorLang, 'title', e.target.value)}
            onFocus={() => setSelectedItemId(find('title')?.id)}
          />
        </div>
        {missing('title')}
        {tools(find('title'))}
      </div>

      <div className="space-y-3" id={`words-${find('message')?.id}`}>
        <div className="space-y-2">
          <label htmlFor="card-message" className="block text-sm font-semibold text-ink">Message</label>
          <textarea
            id="card-message" ref={messageRef} className={`${inputClass} h-24 resize-none`} value={words.message || ''} placeholder="We invite you to celebrate with us"
            onChange={(e) => updateContent(editorLang, 'message', e.target.value)}
            onFocus={() => setSelectedItemId(find('message')?.id)}
          />
        </div>
        {placeholders('message', PLACEHOLDERS)}
        {missing('message')}
        {tools(find('message'))}
      </div>

      {custom.map((item, index) => (
        <div key={item.id} className="space-y-3" id={`words-${item.id}`}>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor={`line-${item.id}`} className="text-sm font-semibold text-ink">Text Line {index + 1}</label>
              <Button size="icon-sm" variant="danger" icon={Trash2} onClick={() => deleteItem(item.id)} aria-label={`Delete text line ${index + 1}`} title="Delete" />
            </div>
            <input
              id={`line-${item.id}`} className={inputClass} value={words[item.textKey] || ''} placeholder="Your words"
              onChange={(e) => updateContent(editorLang, item.textKey, e.target.value)}
              onFocus={() => setSelectedItemId(item.id)}
            />
          </div>
          {tools(item)}
        </div>
      ))}

      <Button icon={Plus} fullWidth onClick={() => onAddElement('text_line')}>Add a Text Line</Button>
    </div>
  );
}
