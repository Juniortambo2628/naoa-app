import { useEffect } from 'react';
import { SiteLayout, Container, Eyebrow, PillLink } from '@okjt/site';

/** Naoa's own "not found" (a wedding's site has components/NotFound). */
export default function PageNotFound() {
  // After the layout's own (its default title), so the tab says so too.
  useEffect(() => { document.title = 'Page not found | Naoa'; }, []);
  return (
    <SiteLayout>
      <Container className="py-24 lg:py-36">
        <div className="mx-auto max-w-2xl text-center">
          <Eyebrow>Page not found</Eyebrow>
          <h1 className="mt-3 !font-display text-5xl !font-light tracking-tight !text-ink sm:text-6xl">We can’t find that page</h1>
          <p className="mt-4 text-lg leading-relaxed text-soft">The link may be old, or the address may have a typing mistake. If you’re looking for a couple’s website, ask them to send you its link again.</p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <PillLink to="/" size="lg">Go to the home page</PillLink>
            <PillLink to="/weddings" variant="outline" size="lg">Your weddings</PillLink>
          </div>
        </div>
      </Container>
    </SiteLayout>
  );
}
