import { useState, useEffect } from 'react';
import { contentService } from '../../services/api';
import { Button, notifyError, notifySuccess } from '@okjt/ui';
import { useAdminAction, useUnsavedChangesGuard, EditableFieldset, AdminInput, AdminPageHero, AdminSelect, AdminTextarea, EmptyState } from '@okjt/dashboard';
import { Info, Save, Eye, EyeOff, Layout, Sparkles } from 'lucide-react';
import Page, { Notice } from '../../components/admin/Page';
import ImageUpload from '../../components/admin/ImageUpload';
import { useContent } from '../../context/ContentContext';
import useSiteLanguages from '../../hooks/useSiteLanguages';
import { canAutoTranslate, uiFallback } from '../../config/languages';

const TIME_OPTIONS = [
    '12:00 AM', '12:30 AM', '1:00 AM', '1:30 AM', '2:00 AM', '2:30 AM', '3:00 AM', '3:30 AM', '4:00 AM', '4:30 AM', '5:00 AM', '5:30 AM', '6:00 AM', '6:30 AM', '7:00 AM', '7:30 AM', '8:00 AM', '8:30 AM', '9:00 AM', '9:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM',
    '12:00 PM', '12:30 PM', '1:00 PM', '1:30 PM', '2:00 PM', '2:30 PM', '3:00 PM', '3:30 PM', '4:00 PM', '4:30 PM', '5:00 PM', '5:30 PM', '6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM', '9:30 PM', '10:00 PM', '10:30 PM', '11:00 PM', '11:30 PM'
];

const SECTIONS = [
    {
        key: 'home_hero',
        label: 'Home Hero',
        fields: [
            { key: 'subtitle', label: 'Top Label (e.g. We\'re Getting Married)', type: 'text' },
            { key: 'location', label: 'Location Text (e.g. Nairobi)', type: 'text' }
            // Wedding date and venue are configured centrally on Settings › Wedding Details.
        ]
    },
    {
        key: 'countdown',
        label: 'Countdown Timer',
        fields: [
            // The countdown date comes from Settings › Wedding Details (wedding_date).
            { key: 'title', label: 'Section Title', type: 'text' },
            { key: 'subtitle', label: 'Subtitle', type: 'text' }
        ]
    },
    {
        key: 'our_story',
        label: 'Our Story',
        fields: [
            { key: 'title', label: 'Section Title', type: 'text' },
            { key: 'content', label: 'Story Text (Part 1)', type: 'textarea' },
            { key: 'content_2', label: 'Story Text (Part 2)', type: 'textarea' },
            { key: 'bride_image', label: 'Bride Image', type: 'image' },
            { key: 'groom_image', label: 'Groom Image', type: 'image' },
            { key: 'quote', label: 'Love Quote', type: 'text' }
            // Bride & groom names come from Settings › Wedding Details.
        ]
    },
    {
        key: 'events',
        label: 'Wedding Timeline (Home)',
        fields: [
            { key: 'title', label: 'Main Section Title', type: 'text' },
            { key: 'description', label: 'Intro Text/Subtitle', type: 'textarea' },
            
            // Event 1
            { key: 'h1', label: 'First Event (e.g. Ceremony)', type: 'header' },
            { key: 'event_1_time', label: 'Time', type: 'time_range' },
            { key: 'event_1_title', label: 'Event Title', type: 'text' },
            { key: 'event_1_location', label: 'Location', type: 'text' },
            { key: 'event_1_map_link', label: 'Map Link (Google Maps URL)', type: 'text' },
            { key: 'event_1_description', label: 'Description', type: 'textarea' },

            // Event 2
            { key: 'h2', label: 'Second Event (e.g. Cocktail)', type: 'header' },
            { key: 'event_2_time', label: 'Time', type: 'time_range' },
            { key: 'event_2_title', label: 'Event Title', type: 'text' },
            { key: 'event_2_location', label: 'Location', type: 'text' },
            { key: 'event_2_map_link', label: 'Map Link (Google Maps URL)', type: 'text' },
            { key: 'event_2_description', label: 'Description', type: 'textarea' },

            // Event 3
            { key: 'h3', label: 'Third Event (e.g. Reception)', type: 'header' },
            { key: 'event_3_time', label: 'Time', type: 'time_range' },
            { key: 'event_3_title', label: 'Event Title', type: 'text' },
            { key: 'event_3_location', label: 'Location', type: 'text' },
            { key: 'event_3_map_link', label: 'Map Link (Google Maps URL)', type: 'text' },
            { key: 'event_3_description', label: 'Description', type: 'textarea' }
        ]
    },
    {
        key: 'gallery',
        label: 'Gallery',
        fields: [
            { key: 'title', label: 'Section Title', type: 'text' }
        ]
    },
    {
        key: 'rsvp',
        label: 'RSVP',
        fields: [
            { key: 'title', label: 'Section Title (CTA)', type: 'text' },
            { key: 'deadline_text', label: 'Deadline Text', type: 'text' },
            { key: 'description', label: 'Instructions', type: 'textarea' },
            { key: 'background_image', label: 'Background Image', type: 'image' }
        ]
    },
    {
        key: 'gifts',
        label: 'Gift Registry',
        fields: [
            { key: 'title', label: 'Section Title', type: 'text' },
            { key: 'description', label: 'Message', type: 'textarea' }
        ]
    },
    {
        key: 'programme_page',
        label: 'Events Page (Full)',
        fields: [
            { key: 'title', label: 'Page Title', type: 'text' },
            { key: 'description', label: 'Subtitle/Description', type: 'textarea' }
            // Wedding date and venue are configured centrally on Settings › Wedding Details.
        ]
    },
    {
        key: 'songs_page',
        label: 'Song Requests Page',
        fields: [
            { key: 'title', label: 'Page Title', type: 'text' },
            { key: 'description', label: 'Subtitle/Description', type: 'textarea' }
        ]
    },
    {
        key: 'playlist',
        label: 'Playlist',
        fields: [
            { key: 'title', label: 'Title', type: 'text' },
            { key: 'description', label: 'Subtitle/Description', type: 'textarea' }
        ]
    },
    {
        key: 'guestbook_page',
        label: 'Guestbook Page',
        fields: [
            { key: 'title', label: 'Page Title', type: 'text' },
            { key: 'description', label: 'Subtitle/Description', type: 'textarea' }
        ]
    },
    {
        key: 'faqs',
        label: 'FAQ Page',
        fields: [
            { key: 'title', label: 'Page Title', type: 'text' },
            { key: 'description', label: 'Subtitle/Description', type: 'textarea' }
        ]
    },
    {
        key: 'contact',
        label: 'Contact Page',
        fields: [
            { key: 'title', label: 'Page Title', type: 'text' },
            { key: 'description', label: 'Subtitle/Description', type: 'textarea' }
        ]
    },
    {
        key: 'footer',
        label: 'Footer',
        fields: [
            // Couple names come from Settings › Wedding Details.
            { key: 'message', label: 'Closing Message', type: 'text' },
            { key: 'contact_email', label: 'Contact Email', type: 'text' },
            { key: 'contact_phone', label: 'Contact Phone', type: 'text' },
            { key: 'hashtag', label: 'Wedding Hashtag', type: 'text' }
        ]
    }
];

const PAGES = [
    { id: 'home', label: 'Home Page', sections: ['home_hero', 'countdown', 'our_story', 'events', 'gallery', 'rsvp', 'gifts', 'footer'] },
    { id: 'programme', label: 'Events Page', sections: ['programme_page'] },
    { id: 'songs', label: 'Songs', sections: ['songs_page', 'playlist'] },
    { id: 'guestbook', label: 'Guestbook', sections: ['guestbook_page'] },
    { id: 'faqs', label: 'FAQs', sections: ['faqs'] },
    { id: 'contact', label: 'Contact', sections: ['contact'] }
];

export default function ContentManager() {
  const { contents: globalContents, loading, updateLocalContent } = useContent();
  const [contents, setContents] = useState({});
  // One section at a time; the side panel lists every section, grouped by page.
  const [activeKey, setActiveKey] = useState('home_hero');
  const [activeLang, setActiveLang] = useState('en');
  const [translating, setTranslating] = useState(null);
  // The wedding's site languages (Settings › Languages); English is written first.
  const languages = useSiteLanguages();
  const activeLanguage = languages.find(l => l.code === activeLang) || languages[0];
  const autoTargets = languages.filter(l => canAutoTranslate(l.code));
  const manualLanguages = languages.filter(l => l.code !== 'en' && !canAutoTranslate(l.code));

  useEffect(() => {
    if (globalContents && Object.keys(globalContents).length > 0) {
        setContents(globalContents);
    }
  }, [globalContents]);

  const handleUpdate = async (sectionKey, field, value) => {
      const currentSection = contents[sectionKey] || { content: {} };
      const currentContent = currentSection.content || {};
      
      let newContentValue;

      // Check if field is multi-lingual
      const fieldConfig = SECTIONS.find(s => s.key === sectionKey)?.fields.find(f => f.key === field);
      const isMultiLang = fieldConfig?.type === 'text' || fieldConfig?.type === 'textarea';

      if (isMultiLang) {
          const existingValue = typeof currentContent[field] === 'string' 
              ? { en: currentContent[field] } 
              : (currentContent[field] || {});

          newContentValue = {
              ...existingValue,
              [activeLang]: value
          };
      } else {
          newContentValue = value;
      }

      const newContents = {
          ...contents,
          [sectionKey]: {
              ...currentSection,
              content: {
                  ...currentContent,
                  [field]: newContentValue
              }
          }
      };
      setContents(newContents);
  };

  const saveVisibility = useAdminAction(
      (sectionKey, content, visible) => contentService.update(sectionKey, { content, is_visible: visible }),
      {
          success: (_, sectionKey, __, visible) => `${sectionKey.replace('_', ' ')} is now ${visible ? 'enabled' : 'disabled'}`,
          error: 'Failed to update visibility',
          // Revert on failure
          onError: (_, sectionKey, __, visible) => updateLocalContent(sectionKey, { is_visible: !visible }),
      },
  );

  const handleToggleVisibility = (sectionKey) => {
      const currentSection = contents[sectionKey] || { content: {}, is_visible: true };
      const newVisibility = currentSection.is_visible === false; // Toggle it
      
      // Update context state immediately
      updateLocalContent(sectionKey, { is_visible: newVisibility });
      
      // Also update local draft state
      setContents(prev => ({
          ...prev,
          [sectionKey]: {
              ...(prev[sectionKey] || { content: {} }),
              is_visible: newVisibility
          }
      }));
      
      // Auto-save visibility change
      saveVisibility.run(sectionKey, currentSection.content, newVisibility);
  };

  const handleTranslate = async (sectionKey, fieldKey) => {
      const sectionContent = contents[sectionKey]?.content || {};
      const sourceText = typeof sectionContent[fieldKey] === 'string' 
          ? sectionContent[fieldKey] 
          : sectionContent[fieldKey]?.['en'];

      if (!sourceText) {
          notifyError('Please enter English text first.');
          return;
      }

      setTranslating({ section: sectionKey, field: fieldKey });
      
      try {
          const updates = {};
          await Promise.all(autoTargets.map(async (lang) => {
              const res = await contentService.translate(sourceText, lang.mt);
              updates[lang.code] = res.data.translation;
          }));

          const currentFieldData = typeof sectionContent[fieldKey] === 'object' ? sectionContent[fieldKey] : { en: sourceText };
          
          const newContents = {
              ...contents,
              [sectionKey]: {
                  ...contents[sectionKey],
                  content: {
                      ...sectionContent,
                      [fieldKey]: {
                          ...currentFieldData,
                          ...updates
                      }
                  }
              }
          };
          setContents(newContents);
          if (manualLanguages.length) {
              notifySuccess(`Translated into ${autoTargets.map(l => l.name).join(', ')}. ${manualLanguages.map(l => l.name).join(', ')} can't be translated automatically yet: write ${manualLanguages.length > 1 ? 'them' : 'it'} by hand.`);
          }
      } catch (err) {
          console.error(err);
          notifyError('Translation failed. Please try again.');
      }
      setTranslating(null);
  };

  const saveSection = useAdminAction((sectionKey) => {
      const sectionData = contents[sectionKey];
      return contentService.update(sectionKey, {
          content: sectionData.content,
          is_visible: sectionData.is_visible ?? true,
      });
  }, {
      success: (_, sectionKey) => `${SECTIONS.find(s => s.key === sectionKey)?.label || 'Section'} saved`,
      error: 'Failed to save.',
      // The site's copy now matches the draft (clears the unsaved dot).
      onSuccess: (_, sectionKey) => updateLocalContent(sectionKey, { content: contents[sectionKey]?.content }),
  });
  const handleSave = saveSection.run;

  // Unsaved edits: the draft differs from what the site currently has.
  const isDirty = (key) => JSON.stringify(contents[key]?.content ?? {}) !== JSON.stringify(globalContents?.[key]?.content ?? {});
  useUnsavedChangesGuard(SECTIONS.some((section) => isDirty(section.key)));

  if (loading) return <EmptyState loading rows={6} />;

  const section = SECTIONS.find(s => s.key === activeKey) || SECTIONS[0];
  const page = PAGES.find(p => p.sections.includes(section.key));
  const sectionData = contents[section.key] || { content: {} };
  const sectionVisible = sectionData.is_visible !== false;
  const panelItems = PAGES.flatMap(p => p.sections.map(key => {
      const def = SECTIONS.find(s => s.key === key);
      const hidden = contents[key]?.is_visible === false;
      return def && {
          id: key,
          label: def.label,
          group: p.label,
          muted: hidden,
          description: hidden ? 'Hidden on the site' : undefined,
          dot: isDirty(key),
      };
  })).filter(Boolean);

  return (
    <Page
      card={{
        title: section.label,
        description: [!sectionVisible && 'Hidden on the site', isDirty(section.key) && 'Unsaved changes'].filter(Boolean).join(' · ') || `On the ${page?.label}`,
      }}
      actions={[
        {
          id: 'save-section',
          label: saveSection.isPending(section.key) ? 'Saving...' : 'Save',
          icon: Save,
          variant: 'secondary',
          onClick: () => handleSave(section.key),
          disabled: !isDirty(section.key) || saveSection.isPending(section.key),
        },
        {
          id: 'toggle-visibility',
          label: sectionVisible ? 'Hide on site' : 'Show on site',
          icon: sectionVisible ? EyeOff : Eye,
          onClick: () => handleToggleVisibility(section.key),
          disabled: saveVisibility.isPending(section.key),
        },
      ]}
      panel={{
        id: 'cms',
        title: 'Page Sections',
        icon: Layout,
        subtitle: 'Pick a section to edit. Dots mark unsaved edits.',
        items: panelItems,
        activeId: section.key,
        onChange: setActiveKey,
      }}
      hero={
        <AdminPageHero
          title="Website Content"
          description="The words and pictures on your wedding website"
          breadcrumb="CMS"
        />
      }
      filters={{
        groups: [{
          id: 'language',
          label: 'Language',
          options: languages.map(lang => ({ id: lang.code, label: lang.name })),
          value: activeLang,
          onChange: setActiveLang,
        }],
      }}
    >
      {activeLang !== 'en' && !canAutoTranslate(activeLang) && (
        <Notice icon={Info} title={`Write the ${activeLanguage?.name} by hand.`}>
          It can’t be translated automatically yet. Until you do, guests reading in {activeLanguage?.native} see
          your {uiFallback(activeLang).includes('sw') ? 'Kiswahili text, or English' : 'English text'}.
        </Notice>
      )}
      <EditableFieldset>
        <div className="grid grid-cols-1 gap-x-4 gap-y-5 @xl:grid-cols-2">
          {section.fields.map((field) => {
            if (field.type === 'header') {
              return <h3 key={field.key} className="border-t border-tone-200 pt-5 text-base font-semibold text-ink @xl:col-span-2">{field.label}</h3>;
            }
            const raw = sectionData.content?.[field.key];
            const wide = field.type === 'text' ? '' : '@xl:col-span-2';

            if (field.type === 'time_range') {
              const [start = '', end = ''] = (typeof raw === 'string' ? raw : '').split(' - ');
              const change = (from, to) => handleUpdate(section.key, field.key, from && to ? `${from} - ${to}` : from || to);
              return (
                <div key={field.key} className={`grid grid-cols-2 gap-4 ${wide}`}>
                  <AdminSelect label="Starts" value={start} onChange={(e) => change(e.target.value, end)}>
                    <option value="">Choose a time</option>
                    {TIME_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </AdminSelect>
                  <AdminSelect label="Ends (optional)" value={end} onChange={(e) => change(start, e.target.value)}>
                    <option value="">Not set</option>
                    {TIME_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </AdminSelect>
                </div>
              );
            }

            const id = `${section.key}-${field.key}`;
            const isImage = field.type === 'image';
            const value = typeof raw === 'string' ? (activeLang === 'en' ? raw : '') : raw?.[activeLang] || '';
            const Input = field.type === 'textarea' ? AdminTextarea : AdminInput;
            return (
              <div key={field.key} className={wide}>
                <div className="mb-1.5 flex min-h-8 items-center justify-between gap-2">
                  <label htmlFor={isImage ? undefined : id} className="text-sm font-medium text-tone-600">
                    {field.label}{!isImage && activeLang !== 'en' && ` in ${activeLanguage?.name}`}
                  </label>
                  {!isImage && activeLang === 'en' && autoTargets.length > 0 && (
                    <Button edit
                      size="icon-sm"
                      icon={Sparkles}
                      onClick={() => handleTranslate(section.key, field.key)}
                      loading={translating?.section === section.key && translating?.field === field.key}
                      aria-label={`Translate ${field.label}`}
                      title={`Translate into ${autoTargets.map((l) => l.name).join(', ')}`}
                    />
                  )}
                </div>
                {isImage ? (
                  <ImageUpload currentImage={raw} onUpload={(url) => handleUpdate(section.key, field.key, url)} />
                ) : (
                  <Input
                    id={id}
                    rows={field.type === 'textarea' ? 4 : undefined}
                    value={value}
                    onChange={(e) => handleUpdate(section.key, field.key, e.target.value)}
                  />
                )}
              </div>
            );
          })}
        </div>
      </EditableFieldset>
    </Page>
  );
}
