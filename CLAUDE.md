# maw-photos-solid

The photos web app for mikeandwan.us: Solid 2, TanStack Router 2 and Solid Query 6,
Vite, Tailwind, Kobalte, with Auth0 sign-in. Talks to the maw-media api.

## Tooling

- **bun only** - `bun install`, `bun add [-d]`, `bun remove`, `bun run <script>`, and
  `bunx` instead of `npx`. `bun.lock` is the only lockfile; a dependency change must
  show up there. A `package-lock.json` appearing means npm was used by mistake.
- Node version is in `.nvmrc`.
- Scripts: `dev`, `test` (vitest), `lint`, `typecheck`, `format`, `build` - see `package.json`.
- Before committing:
  `bun run typecheck && bun run lint && bun run test --run && bun run format:check`
  (`test` alone starts vitest in watch mode).

## Layout

`src/_*` is shared code: `_components`, `_contexts` (auth, settings, shortcuts;
`api/` holds the queries), `_media` (the grid, map, bulk edit and fullscreen views
and their services), `_router`, `_models`, `_testing`, `_themes`. Every other folder
is one area of the app (`category`, `people`, `places`, `random`, `search`,
`stats`, `settings`, ...) with its routes, screens and hooks.

## Wording

On screen, say "media" for what can be a photo or a video, and "media item" to count it ("3 media
items"). "Photo" is only for what a video can not be, such as the Who card. Somebody new, on the
invitation and view only link pages, reads "photos and videos" instead.

## Dev server

- Must run on **port 3000**: Auth0 only allows the
  `https://dev-photos.mikeandwan.us:3000` callback. `vite.config.ts` sets the port
  but not `strictPort`, so when 3000 is taken Vite moves to 3001 and sign-in fails
  (blank page, 403 on authorize, "Callback URL mismatch"). Check the port first
  (`ss -ltnp`); if a dev server is already on 3000, use it (it serves the same tree)
  rather than starting another.
- It serves HTTPS on that hostname only - `curl http://localhost:3000` gets an empty
  reply even when healthy. Probe `https://dev-photos.mikeandwan.us:3000`.

## Branches and releases

- Work on `dev`.
- A release is a `prep release` commit on `dev` (bump `package.json` `version`, add a
  `src/about/ReleaseNotes.tsx` entry), then `main` is pushed. Pushing `main` runs
  `.github/workflows/main.yml`, which builds and publishes production - leave that
  push to the owner unless asked.

## Dependencies

Prefer waiting for an upstream release over replacing a lagging dependency with
in-house code or native elements. When a library blocks progress outright, a
temporary shim is acceptable if it is API-identical to the package, so removing it
is an import swap (`src/_components/listing/_virtualizer.ts` stands in for
`@tanstack/solid-virtual` this way). Raise a replacement only if a blocker turns
long-lived.

Checking for updates: `bun outdated` stays quiet about the release-candidate pins
(solid-query 6, solid-router 2) - check those with `npm view <pkg> dist-tags`, and
re-check the blockers in the status header of `docs/solid2-migration-plan.md`.

## Verifying

jsdom has no layout and many Solid 2 / router failures are silent, so a green test
run is not enough for listing, scroll, router or query-loading changes - check them
in the browser. Read `docs/known-pitfalls.md` before working in those areas.

Browser checks behind sign-in: the owner signs the DevTools browser in - never enter
credentials. An Auth0 update needs one of these sign-in checks.

## Docs

- `docs/known-pitfalls.md` - silent failure modes found the hard way, and approaches
  tried and rejected
- `docs/solid2-migration-plan.md` - the Solid 2 migration, its decisions and
  remaining upstream blockers
- `docs/ui-redesign-plan.md` - the UI redesign (done; its status header lists what
  was later undone) and the decisions behind today's toolbars, settings and shortcuts
