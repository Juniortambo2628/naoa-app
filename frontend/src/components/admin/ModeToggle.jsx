import { ThemeToggle } from '@okjt/ui';

/**
 * The header's light/dark switch (the kit's). The dashboard opens light until
 * someone picks dark; the choice is kept on their device, and is the same one
 * as on Naoa's own pages. On phones it is in the account menu instead.
 */
export default function ModeToggle() {
  return <ThemeToggle className="hidden rounded-xl p-2 text-soft transition-colors hover:bg-accent/10 hover:text-accent md:inline-flex" />;
}
