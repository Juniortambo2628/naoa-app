import { render } from '@testing-library/react';
import useContrastPanel from './useContrastPanel';

function Shell({ open }) {
  useContrastPanel();
  return open ? <aside data-side-panel='expanded' className='bg-surface' /> : <div><aside data-side-panel='collapsed' /></div>;
}

test('every side panel takes the opposite colours, also after it is collapsed', async () => {
  const { container, rerender } = render(<Shell open />);
  expect(container.querySelector('aside').className).toBe('bg-surface okjt-contrast');
  rerender(<Shell open={false} />);
  await Promise.resolve();
  expect(container.querySelector('aside').className).toBe('okjt-contrast');
});
