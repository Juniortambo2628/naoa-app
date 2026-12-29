# Naoa

Naoa is a wedding planning platform: couples and planners run their wedding (guests,
invitations, seating, budget, vendors) in the dashboard, and each wedding gets its
own guest website. Laravel 12 API in `backend/`, React 19 app in `frontend/`.
Progress and context: `docs/PROGRESS.md`.

## The OKJT kit

This project is built on the OKJT kit: `@okjt/ui`, `@okjt/site`,
`@okjt/dashboard` and `okjt/laravel-kit`, from `packages/` in
Juniortambo2628/OKJT. A fix made in the kit reaches every OKJTech project; a
fix made only here reaches only this one. So:

- **Use the kit before writing your own.** Before adding a component, hook,
  middleware or service, check whether the kit has it (each package's README,
  and `packages/UPGRADING.md` for what's new). The kit's components take
  options for how they look; set those rather than restyling the kit's
  classes with `!important` or `:has()`.
- **Never edit kit code** in `node_modules/` or `vendor/`, and never copy a
  kit piece into this project to change it.
- **Kit candidates.** When the kit is missing something or has a bug, make
  the smallest change here (an option, a thin wrapper) and add a line to the
  pull request: `Kit candidate: <what the kit should gain>`. Do the same when
  you build something here that isn't specific to this product and another
  OKJTech project could use. These lines are how fixes get back into the kit
  (OKJT `packages/CONSOLIDATION_PLAN.md`) instead of staying in one project.
- **Kit updates.** Dependabot opens a pull request when a kit version is
  released. Building on it: follow that release's entry in OKJT
  `packages/UPGRADING.md`, delete this project's own copy of anything the kit
  now provides, run the checks and the visual tests, and put desktop and
  390 px screenshots in the pull request.

What stays Naoa's own (not kit candidates): guests, invitations, seating,
traditions, storefronts, document reading, the run-sheet, and the guest site.

## The dashboard

Arranged as Mkreativity's, in Naoa's own colours (Kevin, 23 December 2026).

* A page is a short top with its figures, then one card that fits the screen
  (only its body scrolls), with its sections in the panel beside it (a row at the
  top on a phone). Use `Page`, `Block`, `Notice`, `PickRow` and `PickList` from
  `components/admin/Page.jsx`.
* What you can do is on the floating bar, never in a row or the card: pick a row
  (`usePicks`) and the bar shows its actions. One filled button per bar.
  Details, forms and choices are dialogs (`ChoiceDialog` for "pick one of these").
* Dialogs are white with dark words in light and dark alike (Kevin, 29 December
  2026; the kit's look), with no lines between header, body, columns and buttons.
  A colour dark mode changes in `index.css` gets its light value back on
  `.okjt-dialog` there (`colorModeScope.test.js`).
* No capitals, no shadows on cards, no tables that scroll sideways.
* Light by default, and dark for anyone who switches (`ModeToggle`; one choice
  with the marketing pages, kept on the device). A device set to dark doesn't
  change it. The colours are `theme.dashboard` in `okjt.config.js` and "The
  dashboard's look" in `src/index.css`. Use `bg-surface` or `bg-solid`, never
  `bg-white`; wrap a guest-facing preview in `stay-light`. Check both looks, with
  something typed in the fields.
