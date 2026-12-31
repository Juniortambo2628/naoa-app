# Naoa: rules and progress

This repository started on 26 December 2026 as a clean copy, without the earlier history. It is public: never commit a real person's name, phone, account number or message, a password or key, or business plans.

**Rules for working on Naoa:**
- Work on a branch and open a pull request; never push to `main`.
- Update this file in every commit that starts or finishes a task.
- Copy and UI text in plain, friendly English (British spelling: "programme", "colour"); no jargon to couples.
- Every write in admin pages goes through `useAdminAction` (a test, `src/hooks/adminWrites.test.js`, fails otherwise). Read-only service methods must start with `get`, `download`, `export`, `search`… to count as reads.
- Run before committing: `php artisan test` and `vendor/bin/pint --dirty` in `backend/`; `npx eslint src`, `npx vitest run`, `npm run build` in `frontend/`. For UI work, also check it in a browser (desktop and phone width).

**Things that will trip you up (learned the hard way):**
- `useAdminAction(fn, opts)` returns `{ run, pending, isPending(key), allowed }` — there is no `loading`. `run` returns the axios response; the axios interceptor already unwraps `{success, data}`, so the payload is `res.data`. Pass `rethrow: true` when a form must stay open on failure.
- Name clashes already in the codebase: `CalendarController` is the guests' .ics download (the planning calendar is `PlanCalendarController`); `TeamController`/`teamService` are a planner's staff (the wedding team is `WeddingTeamController`/`weddingTeamService`). Before creating any file, check it doesn't exist — a full-file write once overwrote `CalendarController` and had to be restored from git.
- ESLint's react-refresh rule rejects non-component exports from `.jsx` component files; put constants/helpers in a separate `.js` file.
- `framer-motion` owns the floating toolbar wrapper's `transform`; move it with the CSS `translate` property instead.
- Playwright in cloud sessions: the project's Playwright expects a different Chromium build than the one installed. Use `PLAYWRIGHT_CHROMIUM=/opt/pw-browsers/chromium npm run test:visual` (the full visual suite takes a while; run it in the background). For ad-hoc browser checks, `require('playwright')` with `chromium.launch()` works as is.
- In ad-hoc browser checks the kit's `AdminSelect` labels may not resolve with `getByLabel`; target `form select` by position. The dashboard shows a welcome tour and a cookie banner on first visit; set `localStorage` `admin-tutorial-complete=true` and `cookie-consent=accepted` first.
- Composer downloads from GitHub can fail behind the proxy; retrying falls back to git sources and works.
- Automatic document reading needs `ANTHROPIC_API_KEY` in `backend/.env` (model `claude-opus-5-5`, effort medium, via the Anthropic PHP SDK beta messages API with structured outputs). There is no key in this project yet, so live reading of documents and screenshots has never been tried; tests use `tests/Fakes/FakeDocumentReader.php`.
- Local browser checks: backend `php artisan serve --port=8005`, frontend `npx vite --port 5179` (Vite proxies `/api` to 8005), then open `/w/<wedding-slug>/admin/dashboard/...` with an `auth_token` in localStorage. Use an SQLite database for this; seed a wedding and a user token with `php artisan tinker`.

## The staff console on the dashboard's layout (31 December 2026)

`/console` (`pages/platform/Console.jsx`) is arranged as the wedding dashboard: `Page` with its sections in the panel, the kit's `AdminRecordTable` (nothing scrolls sideways on a phone), search, filters and a picked row's actions on the floating bar, and an account's details in a dialog. It is outside a wedding, so it sets for itself what `DashboardShell` sets there: the `admin-theme` class and `--okjt-sidebar-w`. It stays light. Community notes, storefronts and site images keep their own buttons for now.

Your team and Your storefront keep their own simple layout: they already fit a phone. Billing hasn't been touched. `PlatformApp` has the kit's `ConfirmHost`, so `confirmAction` asks in Naoa's own dialog on pages outside a wedding too (without it the kit falls back to the browser's box). Tests: `Console.test.jsx`, `Team.test.jsx`.

## Song requests (without Spotify, 26 December 2026)

Naoa is a product, and Spotify's free access is for non-commercial projects, so song requests no longer use it. A guest types a song and who sings it (`components/SongPicker.jsx`); songs that match are offered as they type (`GET /api/songs/search`, `App\Models\Song`), and any other song can just be typed in. The list is Naoa's own table, the same for every wedding, so what a guest types goes to nobody else. It holds about 207,000 songs, the best known first: well-known wedding songs, then songs by notable artists, with East African artists ranked high. The migration loads it from `backend/resources/songs.tsv.gz` (a title and an artist a line), made from MusicBrainz's canonical data and Wikidata, both CC0 (free for any use). To change the list, replace the file and call `Song::loadList()` from a new migration. MusicBrainz's live search isn't free for a product; don't call it. Tests: `SongListTest`, `SongPicker.test.jsx`.

## The couple's playlist (28 December 2026): built, off until a couple shows it

On Song Requests, "Our playlist" (`AdminSongRequests.jsx`, `PlaylistController`, `App\Models\PlaylistSong`) holds the songs a couple picks from their guests' requests or adds themselves, in their own order, up to 300; the same song isn't added twice, however it's typed. Guests see it on the wedding site's songs page (`components/Playlist.jsx`), above the request form or on its own, once the page section `playlist` is on ("Show to guests", or Modules); it starts off for every wedding. Guests get the titles and artists only, never who asked. No Spotify: playing the songs or making a Spotify playlist needs its business access. Tests: `PlaylistTest`, `Playlist.test.jsx`, `AdminSongRequests.test.jsx`.

## "What was that song?" (28 December 2026): built, off until a couple shows it

On the day, the couple, their team or the DJ notes songs as they play, in the Song log on Song Requests (`hooks/useSongLog.jsx`, `PlayedSongController`, `App\Models\PlayedSong`): "Playing now" on a playlist song, marking a guest's request as played, or "Note a song" for any other, with the time if it was missed (Kenyan, in the last 24 hours). The same song noted twice within five minutes is one play. The log and the guest's request agree: noting one marks the other, taking it off undoes it. Guests see it on their invitation (`components/SongLookup.jsx`), the latest first, once the page section `played_songs` is on ("Show to guests", or Modules). It loads when they press the button, not on a timer, so a full venue on one network doesn't use up the shared limit. Guests get titles, artists and times only, never who asked. Requests marked played before this aren't in the log. Tests: `PlayedSongTest`, `SongLookup.test.jsx`, `AdminSongRequests.test.jsx`.

## Small faults (28 December 2026): fixed

- [x] No made-up wedding date: until a couple chooses one, the guest site, invitation, designer and emails say it's to be confirmed, with no calendar links (`getChosenDate`, `WeddingInfo::weddingDateText`). The pages used to show a placeholder and the emails the day they were sent. The invitation's map waits for the venue's place too
- [x] The invitation email's "respond by" is never a day that has gone
- [x] The Song Requests page uses the title and words set in the Content Manager
- [x] Darker headings on invitations, names for map markers, buttons whose spoken name matches what they show, the designer's menus' arrows and Pages list
- Tests: `NoMadeUpWeddingDateTest`, `DigitalInvitation.test.jsx`, `weddingInfo.test.js`

## One way to write dates (kit 0.55, 28 December 2026)

- [x] Dates and times in the dashboard, the account pages and the lists sent on WhatsApp come from the kit (`formatDay`, `formatDayTime` in `@okjt/ui/helpers`): "5 Jan 2027" and "5 Jan 2027, 14:05" for everyone. They used to follow the browser's language, so could read 1/5/2027. `utils/dates.test.js` fails if a page goes back to that
- Left as they are: the wedding date on the couple's own site and invitation, in the guest's language (`utils/weddingInfo.js`), and times of day on guest pages
- [x] `okjt-seo` (the kit's) in place of `scripts/write-seo.mjs`; the `fit` variant from `@okjt/dashboard/fit.css`

## Kit 0.57.1 (30 December 2026)

- [x] ui 0.17.1, site 0.18.1, dashboard 0.36.1: the two-sided dialogs (documents, the plan, vendors, setting up a wedding) no longer read as a second page to a screen reader, and Tab stays inside them. Nothing changes on screen

## White dialogs in both looks (kit 0.56, 29 December 2026)

- [x] Every dialog, the search window and version history are white with dark words in light and dark, with no lines between header, body, columns and buttons. The dark dashboard's own colours get their light values back inside a dialog (`index.css`; `colorModeScope.test.js`)
- [x] The cookie notice can be read on dark pages (its words were pale on its white card)

## RSVP reminders (by email: on; on WhatsApp: built, switched off)

A guest who hasn't answered can ask, under the RSVP form, for one reminder: they give their own email address (or, once WhatsApp is switched on, their number) and tick yes (`components/RsvpReminder.jsx`, `App\Support\RsvpReminder`). `rsvps:remind` (10:00 Kenyan time) sends it a week before the date to reply by (a month before the wedding), or two days after they asked if that is later; an email that fails is tried again the next day. The email and phone the couple typed are never used. What the guest gave is kept encrypted, given to nobody, and deleted once used, answered or no longer needed. The couple sees only that a guest asked. Turning WhatsApp on: [whatsapp.md](whatsapp.md). Kevin wants no paid services for now (26 December 2026), so it stays off. Tests: `RsvpReminderTest`, `RsvpReminder.test.jsx`.

## Guests' photos (plan §4.10): built

- [x] Sharing a photo, from the gallery or the camera on an invitation, asks whether it shows children and that everyone in it is happy to be shared (`components/PhotoConsent.jsx`, `config/photoRules.js`; kept as `gallery_items.consent_at`, `shows_children`). Photos with children are hidden until the couple approves them (`approved_at`)
- [x] "Is this you or your child? Ask to remove it" under a photo (`components/PhotoRemovalForm.jsx`, `POST /api/gallery/{id}/removal-request`) hides it at once and emails the owners. In Photo Gallery, Take-down requests (`hooks/usePhotoTakedowns.jsx`), the couple removes it, or puts it back with a reason; after 14 days `naoa:retention` removes it. While a request is open nothing shows the photo again, Version history included
- [x] Only the wedding's team gets hidden photos, who sent each one and which show children (`GalleryItem::TEAM_ONLY`)
- [x] Who asked is forgotten 30 days after a request is settled, when guest details are cleared, and when the person asks; clearing guest details also takes guests' names off their photos
- Tests: `PhotoRulesTest`, `PhotoRemovalForm.test.jsx`, `GuestPolaroidCapture.test.jsx`, `GalleryManager.test.jsx`. Photos shared before this have no recorded consent and stay as they were
- [ ] Gallery DPIA (`L8`; people, not code)


## The kit's new looks (kit 0.67, 30 December 2026)

- [x] On by default, as Kevin asked: the dashboard's and the budget's figures are cards with charts (`weeklyTotals` in `utils/guests.js`), one of them in the opposite colours; the big day is an art card; budgets are the kit's `Meter`; choices slide; cards have the soft shadow
- [x] Cards show one part at a time (`tabs` on `Page` and its sections), the budget's figures sit above its card, and the side panel is in the opposite colours with a drawing on it and on dialogs
- [x] Kit 0.70 has all of this by itself, so Naoa's own `useContrastPanel`, `panel-look.css`, `cards: 'soft'`, `sliding`, `countUp`, `drift` and `.okjt-panel` rule are gone. Kept in `index.css`: the `.okjt-contrast` colours, and the rule that makes the panel solid on the glass (a kit candidate). One thing looks different: the list and grid switch on the floating bar slides in one track, so the bar is 4 px taller (its two visual baselines were made again)
- [x] Kit 0.71 has the tabs on cards too (Kevin, 31 December 2026: "move them onto the kit"), so `Page` hands `tabs` to the kit and its own switch is gone. The dashboard looks the same
- [x] Kit 0.72 and 0.73 (Kevin, 31 December 2026): card headings are a glass pill, notifications open in the opposite colours, At a Glance has the kit's `QuickActionCards`, and Venue Location has the map beside its fields (`FormGrid`), so it no longer scrolls
- [x] Kit 0.74 (Kevin, 31 December 2026): the sidebar and top bar are glass cards like the page's, the sidebar with the contour drawing; its groups fold to one line each, one open at a time, and the menu button folds the whole sidebar to icons

## The invitation designer (30 December 2026)

- [x] Three ready-made templates, Garden Arch, Editorial and Heritage, in place of the placeholder photos (`utils/invitationLooks.js`; the drawings are `components/admin/designer/InvitationArt.jsx`, made here, nothing to load). They keep the couple's words, extra lines and pictures, fit long names, and are laid out again when the card is turned. A new design starts from Garden Arch
- [x] A saved design is left as it is, one with an old placeholder photo included: Page, Remove takes the photo off
- [x] Design Tools in five parts (Design, Colours, Words, Items, Page; `components/admin/designer/`). Picking something on the card opens its tools under it. A colour combination now changes the words too
- [x] The floating bar on one row: Add, View, which card, and Download are menus (`ToolbarMenu`)
- [x] Frame and Snap to Grid switches that did nothing now work

## Errors in the browser are written down (31 December 2026)

- [x] A page that breaks on someone's phone now leaves a line on Naoa's own server, in `backend/storage/logs/client-errors-*.log`, for 7 days: the error, the page and the kind of browser. No names or emails; the wedding's address (it usually holds the couple's names) and guests' codes are taken out (`Api\ClientErrorController`, over the kit's). Nothing is sent from the pages emailed links and Google open (`utils/errorReports.js`, `config/okjt.php`). Tests: `ClientErrorTest`, `errorReports.test.js`
