import { useLayoutEffect, useMemo, useRef } from 'react';
import { buttonClass } from '@okjt/ui';

const EXPAND = '<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/></svg>';

/**
 * An answer as the couple wrote it. Each table in it scrolls in its own frame,
 * with a "View" button that opens it larger (onView gets the table's HTML).
 */
export default function FaqAnswer({ html, onView }) {
  const answer = useRef(null);
  // Kept between renders: a new object makes React write the answer again, without the frames.
  const content = useMemo(() => ({ __html: html || '' }), [html]);

  useLayoutEffect(() => {
    answer.current.querySelectorAll('table').forEach((table) => {
      if (table.closest('.table-scroll-container')) return;
      const frame = document.createElement('div');
      frame.className = 'table-wrapper relative my-4 rounded-xl border border-stone-200 bg-white shadow-sm overflow-hidden';

      const header = document.createElement('div');
      header.className = 'bg-[#FFF9F5] px-3 py-2 border-b border-stone-200 flex justify-between items-center';
      const title = document.createElement('span');
      title.className = 'text-xs font-semibold text-stone-700';
      title.textContent = 'Table Data';
      const view = document.createElement('button');
      view.type = 'button';
      view.className = buttonClass({ variant: 'primary', size: 'sm', className: 'expand-table-btn' });
      view.innerHTML = `${EXPAND} View`;
      view.onclick = () => onView(table.outerHTML);
      header.append(title, view);

      const scroll = document.createElement('div');
      scroll.className = 'table-scroll-container overflow-x-auto p-0';
      table.replaceWith(frame);
      scroll.append(table);
      frame.append(header, scroll);
    });
  }, [content, onView]);

  return (
    <div
      ref={answer}
      className="faq-answer-prose text-stone-600 prose prose-stone max-w-none leading-relaxed"
      dangerouslySetInnerHTML={content}
    />
  );
}
