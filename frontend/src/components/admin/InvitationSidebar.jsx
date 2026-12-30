import { LayoutTemplate, Palette, RectangleVertical, Shapes, Type } from 'lucide-react';
import { Skeleton } from '@okjt/ui';
import TemplatesPanel from './designer/TemplatesPanel';
import ColoursPanel from './designer/ColoursPanel';
import TextPanel from './designer/TextPanel';
import ElementsPanel from './designer/ElementsPanel';
import PagePanel from './designer/PagePanel';

/**
 * The designer's tools, in the order a card is made: start from a template,
 * set its colours, write the words, add to it, and set the page itself.
 */
// eslint-disable-next-line react-refresh/only-export-components
export const DESIGNER_TABS = [
  { id: 'templates', label: 'Design', icon: LayoutTemplate },
  { id: 'colours', label: 'Colours', icon: Palette },
  { id: 'text', label: 'Words', icon: Type },
  { id: 'elements', label: 'Items', icon: Shapes },
  { id: 'page', label: 'Page', icon: RectangleVertical },
];

const PANELS = { templates: TemplatesPanel, colours: ColoursPanel, text: TextPanel, elements: ElementsPanel, page: PagePanel };

/**
 * The tools for the active tab, inside the shared page side panel
 * (AdminPageLayout `panel`), which provides the tabs, the card and scrolling,
 * or a bottom sheet on a phone.
 */
export default function InvitationSidebar({ loading, activeTab, ...tools }) {
  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton variant="text" width="100%" height="40px" className="rounded-xl" />
        <Skeleton variant="image" width="100%" height="200px" className="rounded-xl" />
        <Skeleton variant="image" width="100%" height="150px" className="rounded-xl" />
      </div>
    );
  }
  const Panel = PANELS[activeTab] || TemplatesPanel;
  return <Panel {...tools} />;
}
