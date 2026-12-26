import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { MessageSquarePlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSignInPath, useSuggestedCommunities } from '../../hooks/useContributions';
import { NoteCard, NoteForm } from './CommunityNotes';
import { SectionHeading } from '@okjt/site';

/**
 * Communities the guide doesn't cover yet: what people have written about
 * them, and a way to add one. Shown apart from the guide, like all notes.
 */
export default function SuggestedCommunities() {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const signIn = useSignInPath();
  const { data: communities = [] } = useSuggestedCommunities();
  const [adding, setAdding] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['contributions', 'communities'] });

  return (
    <div>
      <SectionHeading
        align="left"
        eyebrow="From the community"
        title="Communities we don’t cover yet"
        text="Kenya has more than forty communities, and our guide doesn’t have them all. If you know a marriage tradition we’re missing, add what you know — readers vote on how far they agree."
      />
      <p className="mt-3 text-sm text-soft">
        Not checked by Naoa. <Link to="/community-guidelines" className="text-accent-strong underline">Community guidelines</Link>
      </p>

      <div className="mt-6">
        {isAuthenticated ? (
          adding ? (
            <NoteForm newCommunity onAdded={() => { setAdding(false); refresh(); }} />
          ) : (
            <button type="button" onClick={() => setAdding(true)} className="inline-flex items-center gap-2 rounded-full bg-fill px-5 py-2 text-sm font-semibold text-on-ink">
              <MessageSquarePlus className="h-4 w-4" aria-hidden="true" /> Add a community
            </button>
          )
        ) : (
          <Link to={signIn} className="inline-flex items-center gap-2 rounded-full bg-fill px-5 py-2 text-sm font-semibold text-on-ink">
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" /> Sign in to add a community
          </Link>
        )}
      </div>

      {communities.length > 0 && (
        <div className="mt-8 space-y-8">
          {communities.map((community) => (
            <div key={community.name}>
              <h3 className="!font-display text-2xl !font-normal !text-ink">{community.name}</h3>
              <ul className="mt-3 space-y-3">
                {community.contributions.map((note) => <NoteCard key={note.id} note={note} onChanged={refresh} />)}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
