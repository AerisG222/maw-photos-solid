# Known pitfalls

Failure modes this app has already paid for. Almost all of them are **silent**:
no compile error, often no console error, and jsdom tests pass. Check here first
when something "just doesn't update", hangs on a skeleton, flashes, or jumps.

Detail lives next to the code where possible - this page is the checklist and the
pointer. The Solid 2 port's own history is in `solid2-migration-plan.md` §3-§4.

## Solid 2 runtime

- **A store writes through to its seed.** `createStore(defaults)` then a write
  mutates `defaults`, and a setter returning a partial object deletes the keys it
  leaves out. Seed with `structuredClone(...)` and write through the draft.
- **Every test fails on a Solid diagnostic** (`src/_testing/diagnostics.ts`). Fix
  the cause - usually `untrack` for a deliberate one-shot read in a `<For>`
  callback, an effect apply or an imperative library call. Allowlist only
  library-side reports, with the reason. A test that provokes one on purpose calls
  `expectDiagnostics(code)`.
- **`onCleanup` must not write** (since 2.0.5: REACTIVE_WRITE_IN_OWNED_SCOPE, even
  for a module-level signal). A teardown that writes - unregistering a shortcut,
  leaving fullscreen, stopping the slideshow - returns its cleanup from `onSettled`
  instead: `onSettled(() => () => stop())`. A cleanup returned from an effect apply
  may write too. In the browser it is only a console report, and only on leaving,
  so a teardown no test unmounts goes unnoticed.
- **The strict-read window follows the component body, not the owner.**
  `runWithOwner(null, ...)` doesn't stop STRICT_READ_UNTRACKED; `untrack` does.
- **Effect applies must not re-ask reactive questions.** Have the compute return the
  action's payload and let the apply only perform it. Values fixed once set belong
  in a plain variable, not a signal.
- **A JSX prop read twice is built twice**, and the extra copy lives on reacting
  (`<Show when={props.x}>{props.x}</Show>` with JSX `x` once made 6 hearts per
  tile). Resolve JSX props once with `createMemo(() => props.x)`.
- **An expression in a JSX prop runs on every read** - `client={props.client ?? new
QueryClient()}` made a new client per read. Compute it once in the body.
- **`class` after a props spread replaces the spread's class** (Solid 1's `classList`
  sat beside it). Combine: `class={[spread.class, {...}]}`.
- **Don't wrap a page in a `<Show>` whose `when` is a list** - it remounts everything
  under it whenever the list changes.
- **Vitest must inline `@solid-primitives/*`** (`vite.config.ts`
  `test.server.deps.inline`), or they get the server build, `isServer` is true and
  breakpoints / window size silently keep their fallbacks.
- **Tests that `vi.mock` an app module must be `*.isolated.test.*`**, or the real
  module is already loaded and the mock silently misses. `_testing/isolation.test.ts`
  enforces the name.
- **Test accessors must be reactive.** `() => "beach"` reads nothing Solid tracks, so
  an untracked read never reports. Pass signals where the app passes stores/memos.
- **Never `preventDefault()` a checkbox's click to control it.** The browser puts a
  cancelled checkbox back the way it was once the click is over - after Solid has
  drawn the new `checked` (writes land at a microtask, inside a real click) - and
  as the state does not change again, nothing draws it back. Let the click through
  and set `evt.currentTarget.checked` to the state you decided (`ViewBulkEdit.tsx`).
  jsdom and script `el.click()` dispatch synchronously and never show it: check
  with a real click.
- **Use `fireEvent`, not a native `el.click()`** - `src/_testing/setup.ts` flushes
  after testing-library events only.
- **Measure dev slowness in the browser before theorizing.** `performanceTracks` in
  `@solidjs/vite-plugin` caused 800 ms tasks and is off in `vite.config.ts`; turn it
  on only to profile.

## Solid Query 6

- **Reading `.data` can suspend for good.** On a disabled query it waits on a promise
  that never settles and the screen holds. Every context builds queries through
  `src/_contexts/api/_queryHooks.ts` - importing `useQuery` straight from
  `@tanstack/solid-query` brings the hang back. "Stuck on skeleton", "page flashes"
  or "jumps to top": check this first.
- **Regions under `QueryBoundary`** (`_components/state/QueryBoundary.tsx`) read
  `suspending(result).data` outright - an `isSuccess &&` gate skips the read, so the
  boundary never sees anything pending. A region fed from elsewhere calls
  `awaitQueries([...])`, which skips switched-off queries. Never read a disabled
  query raw. See the comments in `_queryHooks.ts`.
- **Deliberately still rendering loading/error by hand** (not `QueryBoundary`):
  `BootGate` (a boundary there would wrap the whole router and mis-title every
  render error), the places browse leaf redirect and missing-place notice,
  `ViewMap` (its Google map element must stay mounted), services that gate logic on
  `isSuccess`, mutation `isPending`, and `isFetchingNextPage` spinners.
- **Query data is read plainly; `latest` only on inputs.** A query whose key comes
  from other query data must read that data _tracked_, under a boundary, before the
  query is made (the per-card `<Show>` in `Inspector.tsx`), or mounting mid-refetch
  throws PENDING_ASYNC_UNTRACKED_READ.
- **A `queryFn` must not call accessors** - read them in the options function and
  close over the values.
- **Mutations are Solid actions.** Writes made during `mutate` are held until the
  server answers, and `onMutate`'s return value is _not_ passed to
  `onSuccess`/`onError`. Optimistic UI writes a `createOptimisticStore` overlay
  (`_components/icon/_shownFavorite.ts`). Test through `useMutation` in a
  `createRoot`, never core `MutationObserver`.
- **Answers reconcile by `id`** (`queryClient.ts`), which keeps grids from rebuilding
  on refetch - so list items need stable ids, or set `reconcile` on that query. The
  flip side: a key change whose answer equals the old one notifies nothing, so a
  per-item draft must read the item id in its compute (`void props.activeMedia?.id`
  in `MetadataEditorCard` and `CommentsCard`).

## TanStack Router 2

- **Never write `<Link {...expr}>`** or hand `useLinkProps` a `merge(() =>
props.link)` proxy - use `_router/RouteLink.tsx` and `_router/followLink.ts`.
  jsdom no longer reports it; only the browser does (`RouteLink.tsx` says how to
  recheck).
- **`useSearch` is not purely the validator's output** - the router lays it over the
  raw query string, so a dropped key comes back. Validate again where it's read
  (`useCategoryMediaFilters`, `useCleanCategoriesSearch`).
- **Links don't inherit `search`** - pass `search: true` to keep filters.
- **`buildLocation({ href })` ignores `href`** (`useGoTo` parses it first), and
  `createRouter` must run unowned (`_router/_unowned.ts`).
- **`Link` joins `class` as strings** - array or object classes break.
- **Hot reload can light up a whole toolbar (dev only)**: re-run route modules leave
  `.to` undefined. A plain refresh clears it; not fixed.

## Virtualized listings

- **Context is found where a component is _created_.** Render `{props.children}`
  inside the provider, not a `children()` resolved above it.
- **Use `useScrollElement()`** (null until connected); virtual-core takes up a
  disconnected element once and never retries.
- **Always pass `initialOffset: currentScrollOffset(scrollElement)`**, or a
  virtualizer mounting mid-page jumps to top.
- **`shouldAdjustScrollPositionOnItemSizeChange` is an instance property**, not an
  option - passed through a spread it silently does nothing (`ListingSurface.tsx`
  sets it after creation).
- **Rows wait for `createScrollMargin`'s first measure** - a margin of 0 makes every
  grid think it is at the top.
- **Sticky inside virtual items: position with `top`, not `transform`.**
- **Each virtual row needs its own `pb-2`** - rows lose the flex gap.
- **Scroll restore needs exact row heights**: rows above the viewport keep their
  estimate on Back, and errors multiply by the row count. Text lines are pinned with
  `leading-6`; heights live in `_components/listing/_rows.ts` - a new tile line or
  border must update them. Restore loop: `_components/layout/_scrollRestore.ts`.

## Browser probes

- **A synthetic `keydown` needs its `keyup`** - toolbar shortcuts
  (`createShortcut`) track held keys, so a bare keydown makes later shortcuts miss.
- **Wait ~50 ms between a synthetic input and the click that reads it** - writes
  apply at the next microtask.
- **Don't test scroll restore with `history.pushState` + `popstate`** - those entries
  have no `__TSR_key`, so Back lands at 0. Use links or the router.
- Mount mid-refetch: close a card, `invalidateQueries({ refetchType: "all" })`,
  reopen at once. Tab return: `window.dispatchEvent(new Event("visibilitychange"))`
  (on `window`).

## Known upstream noise

- Kobalte's tooltip logs `STRICT_READ_UNTRACKED "placement"` (it reads our reactive
  prop once). Placement works; ignore it.
- The Solid Query devtools log one unnamed `STRICT_READ_UNTRACKED` per page load,
  pointing at `AppContext.tsx` where they are mounted. The read is
  `client: client()` in `SolidQueryDevtools`'s own body (6.0.0-rc.6). The client
  never changes, so nothing is lost. It is dev-only - the devtools are not in the
  build - and the tests don't render them. TanStack/query#11358 reported the same
  read in the query hooks, which rc.6 now wraps in `untrack`; the devtools still
  don't.

## Tried and rejected

- **View Transitions** - removed 2026-10-30 after a brief white flash in dark theme
  on the owner's machine (also in prod), which stopped once they were gone. Headless
  Chrome never reproduced it. Don't reintroduce them without checking on that
  machine.
- **TanStack Charts for the Stats treemap** - see the comment in
  `src/stats/components/Treemap.tsx`.
