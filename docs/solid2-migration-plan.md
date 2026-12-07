# maw-photos — Solid 2 migration plan

**Status: shipped.** `solid2` was merged into `dev` on 2026-11-29 (the branch is
deleted) and released as v6.0.0 (`main` at `185e251`, 2026-11-29). Still waiting
on upstream - re-check these before more Solid 2 work:

- `@tanstack/solid-router` and `@tanstack/solid-query` shipped on release candidates
  (`2.0.0-rc.12`, `6.0.0-rc.6`). Move to the final releases when they land.
- `@tanstack/solid-virtual` has no Solid 2 build;
  `src/_components/listing/_virtualizer.ts` is a temporary drop-in copy of its
  adapter over `@tanstack/virtual-core`. Restore the package when it peers Solid 2,
  then re-check the virtualization rules in `known-pitfalls.md`.
- TypeScript 7 is held: `typescript-eslint` 8.74 peers `typescript <6.1.0`.
- Solid is held at 2.0.4: `solid-js`, `@solidjs/web` and `@solidjs/diagnostics`
  pinned exactly, plus an `overrides` entry for `@solidjs/signals` (solid-js 2.0.4
  asks for `^2.0.4`). In signals 2.0.5 a projection handed a nested object it has
  already seen keeps the previous one's values, so stepping back to a photo left
  the EXIF card showing the photo just left. `ExifCard.test.tsx` catches it; move
  up once a release passes it. The `onSettled` cleanups 2.0.5 asked for stay -
  they are right on 2.0.4 too.
- Done: `@kobalte/core` is on 2.1.0 (2.0.0 was the first final).

Silent failure modes found during the port are collected in `known-pitfalls.md`.

_A plan, not code. Checked against `solid2` at `e71c535` and the packages published on npm as of 2026-11-18._

The goal is not only to compile on Solid 2. It is to end up with less code, fewer workarounds, and a reactive graph that does less work than today's. Most of the cleverest code in this repo exists to get around Solid 1 and solid-query 5 behavior that 2.0 removes. That code is the real prize.

---

## Decisions — 2026-11-18

Made with the owner. They supersede the recommendations in §2.9, §4 and §5 wherever they differ.

| #   | Question             | Decision                                                                                                                                                                                                                            |
| --- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Kobalte              | **Keep it.** Move to Kobalte 2 when it supports Solid 2.0.x. No native replacement.                                                                                                                                                 |
| 2   | Virtualizer          | **Temporary shim, then back to `@tanstack/solid-virtual`.** `src/_components/listing/_virtualizer.ts` is a drop-in copy of the package's adapter over `@tanstack/virtual-core`, to be deleted once an official Solid 2 build ships. |
| 3   | Boundary granularity | **Per region** to start: page body, inspector card, sidebar (§2.4).                                                                                                                                                                 |
| 4   | Lint                 | **`eslint-plugin-solid/configs/v2-strict`.**                                                                                                                                                                                        |
| 5   | RC dependencies      | Wait: `solid2` merges to `dev` once Router 2 and Query 6 ship final releases (decided 2026-11-20).                                                                                                                                  |

What 1 and 2 mean for the schedule (§2.9 has the detail): the solid-virtual blocker is removed by the shim, so the app can run on 2.0 before TanStack ships an adapter. Kobalte is a **soft blocker**: its alpha already targets the 2.0 API and may run on 2.0.1 with a peer warning.

---

## 0. Ground truth

### What shipped

| Package                                              | Today     | Solid 2 line                       | Status                                                                                                                                                             |
| ---------------------------------------------------- | --------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `solid-js`                                           | 1.9.19    | **2.0.1** (`latest`)               | Stable. `solid-js/web` and `solid-js/store` are gone.                                                                                                              |
| `@solidjs/web`                                       | —         | **2.0.1**                          | New: `render`, `Portal`, `Dynamic`/`dynamic`, JSX types.                                                                                                           |
| `vite-plugin-solid`                                  | 2.11.16   | → **`@solidjs/vite-plugin` 3.0.1** | Renamed package. Has a `diagnostics` option (dev server answers `/__solid/diagnostics`).                                                                           |
| `eslint-plugin-solid`                                | 0.19.0    | **0.20.0**                         | Ships `configs/v2` and `configs/v2-strict`, plus `removed-api`, `no-single-arg-create-effect`, `no-write-in-pure-computation`, `prefer-structured-class` and more. |
| `@solidjs/testing-library`                           | 0.8.10    | 1.0.0-rc.2                         | RC.                                                                                                                                                                |
| `@solidjs/diagnostics`                               | —         | **2.0.1**                          | `captureArtifact` / `expectNoDiagnostics` for vitest.                                                                                                              |
| `@tanstack/solid-query` (+devtools)                  | 5.107     | 6.0.0-rc.6 (published 2026-11-18)  | RC. Peer `solid-js ^2.0.0`. **Rebuilt on 2.0 primitives** (see §2.1).                                                                                              |
| `@tanstack/solid-router`                             | 1.170.43  | 2.0.0-rc.10 (2026-10-31)           | RC. Peer `>=2.0.0-rc.20`. Hook API is unchanged (accessors, `useNavigate`, etc.).                                                                                  |
| `@tanstack/solid-virtual`                            | 3.13.53   | **none**                           | Peer is still `solid-js ^1.3.0`. No 2.0 build on any tag.                                                                                                          |
| `@kobalte/core`                                      | 0.13.14   | 2.0.0-alpha.4                      | Alpha, and its peer is pinned to exactly `2.0.0-rc.16`, not 2.0.x.                                                                                                 |
| `@solid-primitives/{keyboard,media,resize-observer}` | 1.x / 2.x | **2.0.0 / 4.0.0 / 4.0.0**          | Stable, peer `solid-js ^2.0.0`.                                                                                                                                    |

### The AI helpers

`solid-js` ships three agent skills in `node_modules/solid-js/skills/`:

- `solid-2.0`: a short primer with the "three rules" and a 1.x → 2.0 table.
- `solid-2.0-cheatsheet`: the whole API, generated from `CHEATSHEET.md`.
- `reactivity-diagnostics`: one section per dev-mode diagnostic code.

`@solidjs/diagnostics` adds `agent-loops`. `@tanstack/solid-router` 2 ships a `solid-router` skill, and `@solidjs/web` ships `server-components` (not relevant here; this app is client-only).

**Recommendation:** once the packages are installed, register the first three and `agent-loops` in `skills-lock.json` the way `modern-web-guidance` is registered. Then every session on this branch loads the 2.0 rules before writing code. 2.0 is a minefield for 1.x muscle memory, mine included.

### Size of this codebase

451 files, about 28k lines of non-test source, 81 test files. Usage of APIs that change:

| API                                   | Sites / files | 2.0 treatment                                                       |
| ------------------------------------- | ------------- | ------------------------------------------------------------------- |
| `<Show>`                              | 190 / 89      | Mostly unchanged. Function children get accessors (already true).   |
| `createSignal`                        | 129 / 44      | Unchanged API. **Reads lag writes** (§3.1).                         |
| `classList`                           | 65 / 40       | → `class={{…}}` / `class={[…]}`. Compile error if left.             |
| `createMemo`                          | 65 / 29       | Unchanged, and now can be async.                                    |
| `<For>`                               | 59 / 49       | Default is keyed: raw item, index accessor (same as 1.x `For`).     |
| `useQuery`/`useMutation`              | 81 / 16       | solid-query 6 (§2.1, §2.3).                                         |
| `createEffect`                        | 46 / 33       | **Every one rewritten** to `(compute, apply)`; many deleted (§2.2). |
| `.Provider` / `createContext`         | 38 / 19       | `<Ctx value>`; the 18 re-throwing `useXContext` wrappers go.        |
| `setStore(...)` (path or object form) | ~59 / ~27     | **Every one rewritten**: the setter only takes a draft function.    |
| `onCleanup`                           | 26 / 22       | Component-level ones → `onSettled(() => … return cleanup)`.         |
| `children()`                          | 26 / 20       | Unchanged API. Re-check the context-scope pitfall (§3.6).           |
| `ErrorBoundary`                       | 21 / 6        | → `<Errored>`.                                                      |
| `solid-js/store` imports              | 11 / 11       | → `solid-js`.                                                       |
| `mergeProps` / `splitProps`           | 15 / 8        | → `merge` / `omit`.                                                 |
| `onMount`                             | 8 / 7         | → `onSettled`.                                                      |
| `on(...)`                             | 7 / 7         | Removed. The compute half of the effect _is_ the dependency list.   |
| `createResource`                      | 3 / 3         | → async `createMemo` under `<Loading>`.                             |
| `use:` directives                     | 2 sites       | → `ref={swipe(…)}` / `ref={tap(…)}` factories.                      |
| `<Index>`                             | 1             | → `<For keyed={false}>`.                                            |
| `<Suspense>`                          | 1             | → `<Loading>`.                                                      |
| `unwrap`                              | 1             | → `snapshot`, though its only user is deleted anyway (§2.1).        |
| `tabIndex`                            | 1             | → `tabindex`.                                                       |

Nothing uses `batch`, `produce`, `createSelector`, `startTransition`, `createMutable`, `on:` or `attr:`.

---

## 1. Solid 2's key changes, ranked by how much they matter _here_

1. **Async is part of the reactive graph.** A memo can return a Promise. Reading it before it resolves suspends to the nearest `<Loading>`. Once content has shown, a refetch keeps it on screen; `isPending(() => x())` reports that a change is in flight. Errors go to `<Errored>`, which heals itself. This is the change that removes the most code from this app.
2. **Batched, deferred writes.** `setX(v); x()` returns the _old_ value until the microtask (or `flush()`). Writes from one synchronous frame land together, including across an async navigation. This is the change most likely to cause silent bugs here.
3. **Split effects.** `createEffect(compute, apply)`: compute tracks, apply does side effects untracked. The `on()` helper goes away, and so does the whole class of "I accidentally tracked something in my effect" bugs.
4. **No writes from owned scopes.** Writing a signal in a memo, an effect _compute_, or a component body throws in dev. This forces the "derive with an effect" pattern out. That pattern appears often here (§2.2), and it is exactly what writable derived signals (`createSignal(() => …)`) and `createStore(fn)` replace.
5. **Stores are draft-first.** `setStore(s => { s.a.b = 1 })` is the only setter form. `createProjection` / `createStore(fn)` give derived stores with keyed reconciliation.
6. **Actions and optimistic state.** `action(function*(){ … yield … })`, `createOptimistic`, `createOptimisticStore`, `affects`, `refresh`. solid-query 6's `useMutation` is built on these.
7. **JSX/DOM cleanup.** `class` takes objects/arrays, no `classList`, no `use:`, lowercase attributes, `<Ctx value>`, event handlers bind once, boolean attributes mean presence/absence, refs run _before_ attach.
8. **Dev diagnostics with stable codes**, an ESLint v2 config that catches most of the above at lint time, and `@solidjs/diagnostics` to assert "no diagnostics, no wasted re-runs" in tests.

---

## 2. What 2.0 lets this app delete or simplify

This section is the "take full advantage" half. Each item names today's workaround and what replaces it.

### 2.1 The query layer: delete both workarounds

**Today:** `_contexts/api/_queries.ts` wraps `useQuery`/`useInfiniteQuery` in a Proxy so `data` is read from the store's property descriptor and never touches solid-query 5's internal resource. Reading the resource suspended the router's per-match `<Suspense>` (page swap, scroll reset, flashing grid on the first favorite). `_shareUnchanged.ts` re-implements structural sharing because solid-query 5 disables it.

**solid-query 6:** `data` is a `createProjection` over the cache entry. Each landing (refetch, invalidation, `setQueryData`) **reconciles into the existing proxy graph keyed by `reconcile` (default `'id'`)**, so item identity survives refetches by design. Pending reads suspend into `<Loading>`. Result metadata (`isFetching`, `status`, …) is a second projection reconciled per field, so a component reading only `isFetching` re-runs only on that flag. `useMutation` is built on `action` + `createOptimistic`.

**Plan:**

- ~~Delete `_queries.ts` and import from `@tanstack/solid-query` directly.~~ **Superseded (613db3d).** Done in Phase 2, and it hung the categories grid on its skeleton: in v6 reading `data` on a _disabled_ query suspends on a promise that never settles, and an admin-only query is disabled for everyone else. `_contexts/api/_queryHooks.ts` now wraps `useQuery`/`useInfiniteQuery`/`useQueries` so `data` reads as undefined until `isSuccess`/`isRefetchError`, keeping the contract every screen was written for. It stays until a region moves onto `<Loading>` on purpose; such a region reads the raw hooks knowingly (§2.4).
- Delete `_shareUnchanged.ts` and `reconcile: shareUnchanged` in `queryClient.ts`. **Verify one thing first:** a `Date` field (e.g. `Category.effectiveDate`) re-parsed on every fetch. The projection keeps the tile's proxy (it is keyed by `id`), so at worst that single property notifies; the tile is not rebuilt. If the extra notification ever shows up in a trace, the fix is to keep dates as ISO strings in the cache and parse in a memo, not to bring back `shareUnchanged`.
- Router 2's `Match` no longer wraps every match in a boundary of its own. So "a stray read suspends the whole page" stops being a router concern and becomes a choice: **this app decides where `<Loading>` boundaries go** (§2.4).

### 2.2 Effects that derive state: replace with derivations

Of the 46 `createEffect`s, roughly a third write a signal or store from other reactive state. In 2.0 that is the pattern the owned-write guard targets, and each has a direct replacement:

| Site                                                                                                                                                  | Today                                                                   | 2.0                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `places/components/PlaceSearchBar.tsx:28`                                                                                                             | `createEffect(() => setTerm(props.search))`                             | `const [term, setTerm] = createSignal(() => props.search)`: a writable derived signal; it resets when the prop changes and is editable between changes.                                                               |
| `people/components/ClanNameDialog.tsx:33`                                                                                                             | effect sets `name` when `open` flips, then focuses via `queueMicrotask` | writable derived `createSignal(() => props.open ? props.initialName : "")`. Focus moves into the `onSettled`/ref of the opened dialog.                                                                                |
| `_media/detail/MetadataEditorCard.tsx:117`, `AccessCard.tsx:52,59`, `bulk-edit/BulkEditCategoryAccessCard.tsx:34`, `detail/CategoryTeaserCard.tsx:32` | effect resets form/mutation state when the active media changes         | Form state as `createStore(draft => { …from props… }, seed)`, which re-derives when its inputs change. Mutation reset becomes unnecessary: a v6 mutation's state belongs to its action.                               |
| `_contexts/WindowSizeContext.tsx:23`                                                                                                                  | effect copies resize-observer size into a store                         | Expose the primitive's reactive size directly; delete the store.                                                                                                                                                      |
| `_contexts/api/ConfigContext.tsx:95`                                                                                                                  | effect copies `accountStatus.data` into auth state                      | Derive: auth exposes `accountStatus` as a memo over the query. `setAccountStatus` goes away.                                                                                                                          |
| `_media/ViewBulkEdit.tsx:459`                                                                                                                         | effect rebuilds `media` store from list + restrictions                  | `createProjection(() => …, [], { key: "id" })`: keyed, so selection state on unchanged items survives.                                                                                                                |
| `_media/ViewGrid.tsx:144`, `ViewBulkEdit.tsx:95`, `places/Browse.tsx:125`, `category/{Grid,Map}.tsx`, `random/Grid.tsx`, `_media/feed/Grid.tsx`       | effect navigates when state says "you shouldn't be here"                | Where the condition is known from params/loader data → route `beforeLoad` redirect (no flash of the wrong screen). Where it depends on loaded data → split effect `(() => shouldLeave(), leave => leave && goTo(…))`. |
| `categories/components/YearFilter.tsx:24`                                                                                                             | effect syncs `?year=` into settings                                     | Read `search().year ?? area.categoryYearFilter` where it's used; persist on user change only.                                                                                                                         |
| `_components/icon/FavoriteIcon.tsx:20` + `_favoritePulse.ts`                                                                                          | module-level "claim the pulse" handshake through an effect              | Pulse driven by the favorite action's optimistic state (§2.3).                                                                                                                                                        |

Most of the rest are true side effects (Highcharts, Google Maps, Panzoom, IntersectionObserver, `document.documentElement` theme). They become two-phase effects whose compute names exactly what they depend on. This deletes the `void elSize.width; void elSize.height; …` dependency-listing hacks (`ViewGrid.tsx:232`, `_panZoom.ts:38`) and every `on(…)`.

### 2.3 Mutations, favorites and optimistic UI

Today, favorites write through the cache with `patchById` on success and pulse an icon through a module-level handshake.

With solid-query 6 + 2.0, the favorite toggle becomes an action that writes optimistically to the projection: the heart flips in the same frame, and the write reverts on its own if the server rejects it. A "saving…" affordance is a co-written `createOptimistic(false)` flag, not `isPending`. That removes the success-path cache surgery for the simple toggles (`setIsFavorite`, roles, GPS override clear) and makes the UI correct under failure, which today relies on refetch.

`refresh(x)` replaces `refetch()`. `affects(x); refresh(x)` replaces "refetch and show a spinner".

**Done for favorites (2026-11-20):** photos, categories and people. solid-query 6 runs each `mutate` as a Solid action, which holds every write made during it (cache patches included) until the server answers, and does not hand `onMutate`'s result to `onSuccess`/`onError`. So the click is written to a `createOptimisticStore` overlay (`_components/icon/_shownFavorite.ts`), the caches are patched on success in the frame the overlay drops, and a refusal drops the overlay and shows a notice (`_components/notice`). See `_contexts/api/_favoriteMutation.ts`. Roles and the GPS override clear are left as they were. Found on the way: `Tile` built each badge six times and never disposed the copies (a JSX prop read twice).

**Decided 2026-11-21: roles and the GPS override clear stay as they are.** They are not toggles. Each is a form: the boxes hold a draft and Save sends it. Showing the draft before the server answers adds nothing the draft does not already show. The server's answer is the result (roles are written back as stored; a clear falls back to the recorded coordinate, which the screen does not hold). A refusal comes with problems shown beside the draft, so the draft has to survive the failure rather than be reverted. A cleared photo also moves in the places and category views, which need the refetch anyway.

### 2.4 Loading and error boundaries replace `AsyncBoundary`

`_components/state/AsyncBoundary.tsx` (12 users) hand-implements loading / failed / empty / loaded because 1.x queries couldn't suspend safely. Its own comment explains why it can't use `children()`.

In 2.0:

```tsx
<Errored
    fallback={(err, reset) => (
        <ErrorMessage title="Could not load people" error={err()} onRetry={reset} />
    )}
>
    <Loading fallback={<SkeletonGrid />}>
        <Show when={people.data.length} fallback={<EmptyLibrary />}>
            …
        </Show>
    </Loading>
</Errored>
```

- No `when={people.isSuccess}`, no `queries={[…]}` list, no `findQueryError`/`refetchQueries` helper. The boundary knows what is pending and what failed because the reads inside it told it. `reset` re-runs the failed reads.
- **Revalidation never brings the skeleton back.** `<Loading>` only covers branches that never rendered. This is the guarantee the `_queries.ts` workaround was fighting for, now by construction.
- `<Loading on={id()}>` re-arms the skeleton deliberately when stepping to a different person or category, instead of showing the old one.
- `<Reveal>` can order the inspector's lazy cards so they don't pop in out of sequence.

Keep `AsyncBoundary` as a thin composition of `Errored` + `Loading` + empty state if the shared look is worth one component, but it should drop to about 15 lines with no query plumbing.

**Placement rule to adopt:** one `<Errored>` + `<Loading>` per independently loading screen region (page body, inspector card, sidebar). Never read the same query both inside and outside a boundary, or the fallback can never show (dev code `LOADING_ON_OUTSIDE_HOLD`).

### 2.5 Auth bootstrap

`AuthProvider` uses `createResource` + `<Show when={auth0Client()}>` and writes `isLoggedIn`/`user` into a store from inside the fetcher. In 2.0:

```ts
const session = createMemo(async () => { const client = await createAuth0Client(…); …; return { client, isLoggedIn, user }; });
```

with `index.tsx` putting a `<Loading fallback={<Splash/>}>` above the router. State is derived from `session()` rather than copied into a store, and `useAuthContext` drops its null check. Also fix while here: `setState({ isLoggedIn }); setState({ user: … })` is two separate commits today.

**Decided 2026-11-21: keep the plain promise (see Phase 2).** The two commits are already one write. An async memo read with no `<Loading>` above it reports `ASYNC_OUTSIDE_LOADING_BOUNDARY` and defers the root mount, so the conversion needs a `<Loading>` above the router. That boundary would quietly catch every stray pending read in the app, the ones the diagnostic flags today. It would save about 20 lines: the signals, the `then` and the `ready` memo. The actions would still need the client as a plain variable, and the asset session would still need to start before the app renders.

### 2.6 Settings persistence

The four settings providers do:

```ts
setState(update);
saveJson(KEY, state); // ← in 2.0 this saves the PREVIOUS state
```

Replace with one effect per provider, and make the setters plain draft writes:

```ts
createEffect(
    () => JSON.stringify(snapshot(state)),
    json => localStorage.setItem(KEY, json)
);
```

This is shorter, correct by construction, and saves once per frame rather than once per call.

### 2.7 Context

- 38 `.Provider` usages → `<XContext value={…}>`.
- 18 `useXContext` wrappers that re-throw on a missing provider → delete. A default-less `createContext<T>()` already throws `ContextNotFoundError`, and `useContext` is typed `T`. Keep the named hook only where it does more than `useContext`.
- Move any module-scope reactive state into providers (lint rule `no-module-scope-reactive-primitive` finds it). `_favoritePulse.ts` is a candidate.

### 2.8 DOM and JSX

- `classList` (65) → `class={["base", { active: x() }]}`. Also replace template-literal class building. The `prefer-structured-class` lint rule finds it.
- `use:swipe` / `use:tap` → `ref={swipe(opts)}` / `ref={[swipe(a), tap(b)]}`. Drop the "reference the directives so the bundler keeps them" hack in `MainItem.tsx:15`.
- `mergeProps` defaults (`Layout`, `PageHeader`, `StickyHeader`) → `merge({ pinned: true }, props)`. `splitProps` (`Tooltip`, `ToolbarLink`, `PrimaryNavLink`) → `omit(props, …)`.
- `NavGroup.tsx:55` `<Index>` → `<For keyed={false}>`.
- `Inspector.tsx:141` `<Suspense><Dynamic>` → `<Loading>` + the `dynamic()` factory.
- `onMount` (`_scrollRestore.ts`, `ViewGrid.tsx`, `ViewMap.tsx`, `MinimapCard.tsx`, `ShortcutDialog.tsx`, `CategoryListItem.tsx`, `_imageReveal.ts`) → `onSettled`. `ViewMap`/`MinimapCard`'s `isMounted` signal + `createResource` dance collapses into an `onSettled` that awaits the maps loader.

### 2.9 Dependencies: Kobalte and solid-virtual stay, so they gate the switch

Decided: keep both and wait for their Solid 2 releases. How much each one blocks differs:

- **Kobalte: soft blocker.** 7 files use 6 primitives (`dialog` ×3, `alert-dialog`, `dropdown-menu`, `popover`, `tooltip`, `polymorphic`). `2.0.0-alpha.4` already imports from `solid-js` and `@solidjs/web` in the 2.0 shape. Its peer is pinned to exactly `2.0.0-rc.16`, so on 2.0.1 bun will warn, and anything that changed between rc.16 and 2.0.1 may break at runtime. **Plan:** install the alpha on the `solid2` branch and smoke-test the 7 files (open/close, focus return, Esc, menu selection that navigates, which is hazard §3.2). If it works, carry on and move to the first Kobalte 2 release whose peer covers 2.0.x. If it doesn't, those 7 files wait. Kobalte 2 is a major version, so expect its own API changes. Check its changelog when it lands.

**Update 2026-11-21:** on `2.0.0-alpha.5` (dcef28f), whose peer is `^2.0.0`. Smoke-tested in the browser: tooltip, filter popover, actions menu, photo preview, clan delete confirmation and the shortcut list. One bug turned up, and it was the same on alpha.4. Kobalte's dialog answers Escape from a window listener, so the photo view's earlier listener closed the photo beneath an open dialog (fixed in 6f4e846). Still an alpha; move to the first non-alpha release.

- **@tanstack/solid-virtual: was a hard blocker, now shimmed.** `3.13.53` (latest, 2026-11-03; no 2.0 prerelease on any tag) imports `solid-js/store`, `createComputed` and `mergeProps`, none of which exist in 2.0, so it can't even be resolved, and almost every grid renders through `ListingSurface.tsx`. **Done (Phase 0):** `src/_components/listing/_virtualizer.ts` is the package's adapter rewritten in this repo with the same signature and mechanics (index-keyed store, proxy over the core instance), depending only on `@tanstack/virtual-core`, which has no Solid dependency. It is deliberately just the adapter: the listing rules from the virtualization memory (`initialOffset`, the `shouldAdjustScrollPositionOnItemSizeChange` instance property, connected scroll element) stay in `ListingSurface`. Phase 2 ports it to 2.0 like any other file (`createRenderEffect(compute, apply)`, draft/`reconcile` store write, `onSettled`). **Removal:** when `@tanstack/solid-virtual` publishes a Solid 2 peer, add it back, change the one import in `ListingSurface.tsx`, delete the shim, and re-verify the virtualization rules in a browser.
- **@solid-primitives**: bump to the 2.0 majors. Re-check `WindowSizeContext`/`MediaBreakpointContext`. Several of them may become one-liners or disappear, and the vitest `server.deps.inline` workaround may no longer be needed.

---

## 3. Silent hazards: behavior that changes without a compile error

These are what will bite. Each needs an audit pass, not just a lint run.

1. **Reads lag writes.** Any `set…(); …read…` in the same handler sees the old value. Known instance: settings save (§2.6). Audit every handler that writes then reads, especially in services (`BaseMediaService`, `PagedMediaService`, `SlideshowService`, `_navigation.ts`) and in tests. Fix by computing the new value locally, or by moving the read into a derivation. Don't reach for `flush()` in app code.
2. **Writes held with async work.** Writes in the same frame as a navigation or refetch land with it. Closing a menu/dialog then calling `onSelect` that navigates will leave the menu open until the navigation commits. Use `onFlush(() => setOpen(false))` (`FilterMenu`, `ItemActions`, dialogs).
3. **Effects never compare.** If compute returns an equal value, apply still runs. Put a memo in front of anything expensive (Highcharts `setData`, map `updateMap`, Panzoom reset).
4. **Top-level reads in component bodies and `<For>`/`<Show>` callbacks freeze.** Dev warns `STRICT_READ_UNTRACKED`. `const x = props.y` at the top of a component was already a bug in 1.x, but 2.0 also covers flow callbacks.
5. **Event handlers bind once.** `onClick={cond() ? a : b}` never updates. Grep for ternaries in `on*=`.
6. **Refs run before the element is attached.** This directly affects the "disconnected scroll element" pitfall: anything reading layout or `ownerDocument.defaultView` in a ref must move to `onSettled`. `useScrollElement()` must keep returning `null` until connected.
7. **`createRoot` is owned by its parent by default.** `ShortcutWrapper.tsx:66` creates roots per shortcut binding. Check that their lifetime is still what's intended, or use `runWithOwner(null, …)` explicitly.
8. **Boolean attributes are presence/absence.** `aria-*="false"` must be passed as the string `"false"`, or the attribute disappears.
9. **Inputs aren't strictly controlled.** `value={x()}` re-writes whenever _any_ dynamic attribute in the same template re-runs. Search, place search, clan name, metadata editor and bulk-edit forms need the draft-signal pattern (`onInput` → draft, commit on change/submit). Dev warns `UNCOMMITTED_INPUT_OVERWRITTEN`.
10. **`undefined` overrides in `merge`.** Defaults merged under props that are explicitly `undefined` now lose.

---

## 4. Phased plan

The library peers make a big-bang switch unavoidable for the core: nothing compiles until everything is on 2.0. So: do everything possible on 1.x first, then make the switch as short as possible, then exploit.

### Phase 0: On Solid 1, on the `solid2` branch (each step independent, each one leaves the app working)

Each of these is valid on Solid 1 and shrinks the switch.

0. ~~Temporary virtualizer shim over `virtual-core` (§2.9).~~ Done.
1. ~~Settings persistence via one effect per provider (§2.6).~~ Done: `src/_contexts/settings/_persisted.ts`.
2. ~~Derive-by-effect sites that 1.x can express.~~ Done for `WindowSizeContext` (the primitive is passed through; no store, no effect). The rest are deliberately left as split effects that write in `apply`, which Solid 2 allows: the form resets, place search and clan naming become writable derived `createSignal(() => …)` in Phase 4; account status moves with the auth rework (§2.5); bulk edit's list needs selection split out into a projection (§2.2), since a plain derivation would rebuild every tile on every click.
3. ~~Remove `on()` and convert every effect.~~ Done. **No single-argument `createEffect` remains.** All effects use `createSplitEffect(compute, apply, { defer })` from `src/_reactivity/createSplitEffect.ts`, a **temporary bridge** with Solid 2's `createEffect` signature and semantics (no comparison; `apply` untracked, may return a cleanup) implemented on 1.x. Phase 2 turns its imports into `createEffect` from `solid-js` and deletes it. Along the way:
    - Effects keyed on `() => props.activeMedia?.id` now key on a memo of the id, so favoriting (which swaps in a patched copy) no longer clears mutation errors in `AccessCard`/`CategoryTeaserCard` or re-runs neighbor prefetch.
    - The listing redirects read new pure service predicates (`isActiveMediaMissing`, `needsFirstMedia`) in compute and navigate in apply, since a navigation is a write.
    - Where a helper's reads were the real dependencies (`MetadataEditorCard`'s GPS override, `ViewMap`'s active photo), the compute names them.
    - Bugs found: `MinimapCard` tested the `effectiveGps` accessor instead of its value (a photo with no location got a marker at 0,0); `ViewMap` could start a second map if photos were stepped through while it loaded.
4. Component-level `onCleanup` → `onSettled`: folded into Phase 2. With effects already split, it is a mechanical rename of `onMount` plus moving the matching `onCleanup` into the returned function.
5. ~~1.x-legal hazards.~~ Done. No ternary event handlers exist; `tabIndex` → `tabindex`; boolean `aria-pressed`/`aria-expanded` pass `"true"`/`"false"`.
6. ~~"Reads lag writes" audit (§3.1).~~ Done, by a script over every `[x, setX]` pair plus a manual pass over the media services. Fixed: settings save (item 1) and `SlideshowService`, whose timer id now lives in a plain variable. Known and left: `_favoritePulse.ts` claims (reads then writes) from an effect. It is now in `apply`, so it is legal, but two icons for one item in one frame would both pulse. It is deleted in Phase 4 with the optimistic favorite action (§2.3).

Kobalte is not touched in Phase 0 (Decision 1).

### Phase 1: Toolchain (branch `solid2`, will not compile until Phase 2 lands)

- `bun add solid-js@^2 @solidjs/web@^2 @tanstack/solid-query@rc @tanstack/solid-query-devtools@rc @tanstack/solid-router@rc @kobalte/core@alpha @solid-primitives/keyboard@^2 @solid-primitives/media@^4 @solid-primitives/resize-observer@^4`
- `@tanstack/virtual-core` stays as a direct dependency while the shim exists (§2.9). It goes back to being transitive once `@tanstack/solid-virtual` returns.
- `bun remove vite-plugin-solid`; `bun add -d @solidjs/vite-plugin @solidjs/diagnostics @solidjs/testing-library@next eslint-plugin-solid@^0.20`
- `tsconfig.json`: `"jsxImportSource": "@solidjs/web"`. Keep `skipLibCheck` for now, and recheck whether Kobalte 2's declarations still need it.
- `vite.config.ts`: `@solidjs/vite-plugin`, enable `diagnostics` in dev. Revisit the vitest `resolve.conditions` and `server.deps.inline` workarounds.
- `eslint.config.mjs`: `eslint-plugin-solid/configs/v2-strict`.
- Register the Solid skills in `skills-lock.json`.

### Phase 2: Mechanical port (goal: `typecheck` + `lint` clean)

In this order, since each makes the next one's errors legible:

1. Imports: `solid-js/web` → `@solidjs/web`, `solid-js/store` → `solid-js`.
2. Renames: `ErrorBoundary` → `Errored`, `Suspense` → `Loading`, `mergeProps`/`splitProps` → `merge`/`omit`, `onMount` → `onSettled`, `Index` → `For keyed={false}`, `unwrap` → `snapshot`, `.Provider` → value-as-provider.
3. JSX: `classList` → `class`, `use:` → ref factories, attribute casing.
4. Every `setStore`/`setState` → draft form.
5. Every `createEffect` → `(compute, apply)`. Delete the ones §2.2 replaces instead of converting them. Imports of `createSplitEffect` become `createEffect` from `solid-js`, and the bridge file is deleted.
6. `createResource` (3) → async memo / `onSettled`.
7. Query results: v6 types (`data` is no longer `T | undefined` once under a boundary). Expect type errors to point at every place that guarded `data` manually.

**Done (beaa068).** typecheck and v2-strict lint clean. Departures from the list above, each found on the way:

- A Solid 2 store **writes through to the object it was created from**, and a setter that returns a partial object deletes the keys it leaves out. Providers seeded from module-level defaults now `structuredClone` them (`createPersistedStore` too), and every write mutates the draft. `_contexts/_writable.ts` types the providers' own stores writable.
- solid-query 6 has one promise-returning `mutate` (awaiting it still rejects); `mutate(vars, { onSuccess })` became `afterSuccess(mutate(vars), fn)` (`_contexts/api/afterSuccess.ts`). Its `reconcile` is per-query only and already defaults to `"id"`.
- Auth (§2.5) became a plain promise plus signals rather than an async memo: nothing above it to show a fallback, and a `<Loading>` there would hold the whole app on every first-load query. Its failure is thrown from a memo to the app's `Errored`. §2.5 in Phase 4 should be reconsidered with that in mind.
- Router 2 writes signals while it is built, so `createRouter` runs `unowned` (`_router/_unowned.ts`); the app's router is made inside `AuthProvider`.
- Router 2's `buildLocation({ href })` ignores `href`. `useGoTo` takes it apart first; before that, an effect keeping the address navigated on every run (the old freeze).
- Router 2's `Link` joins `class` as strings, so a class passed to it stays a string (`PlaceChain`).

### Phase 3: Behavior port (goal: tests green, zero dev diagnostics)

**Tests green (c239f8c): 487/487.** What it took:

- App faults: `onCleanup` inside `onSettled` (now returned), the virtualizer shim's first render-effect run writing inside the component body (deferred), an optional context with no default (Solid 2 throws; it gets `null`), store reads in an effect's apply (moved into the write or the compute).
- Harness: vitest inlines `@solid-primitives/*`. Loaded by Node they reached `@solidjs/web`'s server build, so `isServer` was true and every breakpoint read as a phone. `src/_testing/setup.ts` flushes after each fired event (testing-library's `eventWrapper`); native `.click()` calls in tests go through `fireEvent`. Remaining `flush()`s mark writes that are separate frames in the page.
  **Found in the browser, fixed with tests:**

- 6484492: STRICT_READ_UNTRACKED on every nav link. Router 2's `useLinkProps` lists its options' keys at setup, so a `merge(() => props.link)` proxy is read untracked; `_router/followLink.ts` hands it a fixed getter set. Still needed on router rc.12 with Solid 2.0.4 (checked 2026-11-25). jsdom stopped reporting a spread `Link` there, so `RouteLink`'s pinned test failed, but the browser still logged 1,280 reports once the call sites were plain `Link` again. The pinned test is gone; `RouteLink.tsx` says how to recheck in the browser. `followLink` now also carries `href`. `createRouter` runs `unowned` (`runWithOwner(null)` does not end the strict-read window; `untrack` does).
- 613db3d: the categories grid stuck on its skeleton. See §2.1: `_queryHooks.ts`.
- b000615: toolbar links lost their padding and highlight. Phase 2 turned `classList` into a `class` written after the spread, which in Solid 2 replaces the spread's class outright; now one class array.

**§3 audit (3eed2e4):** hazards 2, 5, 7, 8, 9 and 10 have no instances. No menu navigates on select; every text input already types into a draft signal; `merge` defaults are never overridden by an explicit `undefined`; `ShortcutWrapper`'s roots are already parented explicitly. Hazard 3 had two: the map re-panned and reopened its popup whenever the listing was rebuilt (now a value-compared memo), and the summary treemap's data was not a memo.

**Diagnostics net (d7817ab), in place of per-screen `captureArtifact` tests:** `src/_testing/diagnostics.ts` captures Solid's diagnostics around _every_ test and fails any test that leaves one, so all ~500 tests are the regression net rather than five screens. Library reports nothing here can repair are listed there with the reason. Today that is one: Kobalte Tooltip seeds a signal from `placement` in its body. A test that provokes a report on purpose calls `expectDiagnostics(code)`. What it found and fixed: `<Link {...props.link}>` everywhere (now `_router/RouteLink.tsx`, with a pinned test that fails once the router stops needing it), `<For>` callbacks in `ListingSurface`, the virtualizer shim, `usePrefetchNeighbors`, `useGoTo`.

**In the browser (2026-11-19):** the dev console on Random, Categories and a category grid, including page loads, filters and a resize, is down to two reports, both upstream and both on their newest pre-release: Kobalte's tooltip `placement` (above) and something inside `SolidQueryDevtools` (dev only). Recheck both when Kobalte 2 or solid-query 6 ships. Fixed on the way: the slideshow duration read once when the page was made (a real bug: a changed setting never reached it), the media screens' redirects re-reading state in the untracked half of their effects, sign-in's actions reading the client's signal, and the categories listing following ~4,500 sources in one memo (`HUGE_FAN_IN`, now one memo per year).

**Still to do:** the browser pass with the dev server's diagnostics endpoint on: browse category → photo → back (scroll restore), favorite, hover preload (watch for a grid flash: v6 reconcile is unverified), inspector cards, map (drag away, let it refetch, it must stay put), bulk edit, settings, place dialogs (close promptly after a save). jsdom cannot catch scroll or virtualization regressions (see the virtualization memory).

### Phase 4: Exploit (goal: delete code)

- §2.1: ~~delete `_queries.ts`, `_shareUnchanged.ts`~~ done in Phase 2; `_queryHooks.ts` replaced the first on purpose (see §2.1) and shrinks as regions move onto `<Loading>`.
- §2.4: `Errored`/`Loading` boundaries, collapse `AsyncBoundary`, delete `_queryError.ts` helpers.
- §2.3: favorites/roles/GPS as optimistic actions (favorites done; roles and GPS decided against, see §2.3); delete `_favoritePulse.ts` and the success-path `patchById` calls that optimistic writes cover.
- §2.5: auth as an async memo (decided against, see §2.5).
- §2.7: delete context wrappers.
- `createProjection` for list-shaped derived state (bulk edit, selection sets in people grid) so per-item reactivity replaces whole-list recomputation.

**Progress (2026-11-19):**

- §2.2 done where it applied, each with a test that fails on the old code:
    - Writable derived signals for PlaceSearchBar, ClanNameDialog, MetadataEditorCard, AccessCard, BulkEditCategoryAccessCard and CommentsCard (c1d5a5a, 42b0cb8, 1ca9ef8).
    - Three of those also read the photo id in the compute. solid-query 6 reconciles a new answer in place, so between two photos with the same empty answer nothing notifies. Typed GPS, ticked roles and a half-written comment had carried over to the next photo; the comment could be posted beneath the wrong photo.
    - YearFilter: listing reads the address (`useCategoryYear`), and the copy into settings stays as the persistence side effect (5c25ee0).
    - Account status is read from its query in AuthProvider. The query client now sits above it (1d515a2).
    - Bulk edit: selection is an id store beside a keyed `createProjection` of the photos (65adb14).
    - The redirect effects are already split effects on runtime state (breakpoint, loaded data), so nothing moves to `beforeLoad`.
    - People grid selection stays a `Set` signal: a toggle rechecks each card's flag but redraws none.
- §2.7 done: 18 context hooks are plain `useContext` (dc6c7aa). Solid 2 throws for a missing provider.
- The seven API contexts are plain hooks (741b1df..e3541b3, 2026-11-20). Categories, Media, Places, People, Clans, Config and Stats only held query factories over `getToken`, so each is now a module of `useX` hooks (`_contexts/api/categories.ts`, …).
    - The 37 `enabled: isLoggedIn` checks went. Every screen that reads them is behind `requireLogin`, and sign-in is settled before the app renders. `BootGate` (the old ConfigProvider gate) keeps its own.
    - Each screen makes the mutations it uses. Their state was shared before, so one screen could show another's pending or failed write. Favorite bookkeeping moved to module scope so two screens still agree on an item's latest click (aa1f924, with a test that fails on the old code).
    - Tests answer the API at `fetch` (`src/_testing/api.tsx`), or seed the cache, instead of faking a service.
    - Source: 2,056 lines out, 1,663 in. JS bundle 1.7 KB gzip smaller.
- §2.3 done for favorites (see §2.3). `_favoritePulse` stays, reshaped: each click is a pulse token taken once, written past the action's hold with `onFlush`.
- Duplicate-copy audit (2026-11-20), after `Tile` was found building each badge six times. In dev, `window.__census()` (`src/_dev/census.ts`) counts live components by name. Compared with the DOM on the category grid and list, categories, people, places, search, stats, settings, random, the open photo with every Inspector card, the category map and bulk edit. Also checked: stepping through photos and toggling labels leave the counts where they were. Nothing else was found.
- §2.4 done for every screen region. `QueryBoundary` (`_components/state/`) is `Errored` + `Loading` + `ErrorMessage`. Its retry refetches whichever query threw the caught error. A region reads its queries through `suspending()` from `_queryHooks.ts`; everything outside the region keeps the settled reads. Converted so far, each with a test for first load, key change, empty and retry:
    - Stats summary and year (f1df7e8)
    - People grid (27c1f40)
    - Places listing (bf9bd35)
    - Search results (69c6a53)
    - Category grid and list (978ce2a)
    - Feed categories (93f26bc)
- Findings from these conversions:
    - A raw read in a region holds every write whose readers depend on it while a refetch is in flight. solid-query 6 returns the in-flight promise whenever `fetchStatus` is not idle, and that includes fetching the next page. A filter typed during a refetch was held.
        - ~~The settled hooks now read `latest(() => data)`; `suspending(q, { whileRefetching: "show-latest" })` did the same for the people grid.~~ Replaced 2026-11-25 (§6.1): data is read plainly, and the people grid takes its filter input through `latest` instead.
        - A region whose key changes keeps plain holds and `<Loading on={key}>`, so the skeleton re-arms for the new key.
    - A disabled query must not be read in a region, because it waits forever. Search mounts its region only once there is a term. The category listings read the no-GPS and restricted lists only while their filters are on.
- Media views (9294d92): the category, feed and random grids and bulk edit. Their content is read from the media services, which read settled queries for the open photo, the slideshow and the redirects. So each services hook gains `awaitLoaded`, built on `awaitQueries()` in `_queryHooks.ts`, and a `loadKey` for `on`. The view reads `awaitLoaded` under a QueryBoundary around the content area only. `awaitQueries` skips a query that is switched off, so a slug matching nothing still settles on an empty grid.
- `AsyncBoundary` deleted (5c1eafc).
- Deliberately left:
    - The map keeps `isLoading`/`loadError`. It shows both over a map element that has to stay mounted.
    - `hasPages` (paged media service, place cover dialogs) and the map's `findQueryError`/`refetchQueries` stay in `_queryError.ts`.
- Dependencies updated to solid-js, @solidjs/web and @solidjs/diagnostics 2.0.3, and router rc.11 (27189be). The only change seen was the order of a link's attributes.

### Phase 5: Measure

Before and after, same machine, production build:

- Bundle: total JS and the entry chunk. Expect a drop from the deleted workarounds, less any growth in Kobalte 2 or the new virtual adapter.
- Traces (Chrome DevTools performance): toggle favorite in a 500-item grid, hover-preload a stale category, step through 20 photos, Back to `year=all` categories. Use `whyDidRun`/`costs` from the diagnostics endpoint to confirm only the expected nodes re-ran.
- Correctness: the two flash bugs in the solid-query memory and the scroll-restore cases must stay fixed **without** their workarounds.

**Results (2026-11-20).** Both builds were measured on the same machine. The base is the merge-base with `dev` (e71c535); the other is `solid2` at 27f7742.

Bundle, production mode, gzip -9:

|                                                 | Base   | solid2 | Change |
| ----------------------------------------------- | ------ | ------ | ------ |
| All JS                                          | 418 KB | 467 KB | +49 KB |
| Loaded up front (`index.html` and its preloads) | 160 KB | 205 KB | +45 KB |

Source maps put all of the growth in the Solid runtime:

- `solid-js` 1.9 was 34 KB raw.
- Solid 2 is 124 KB raw: `@solidjs/signals` 101 KB (its production build), `@solidjs/web` 19 KB and `solid-js` 4 KB.
- App code, Kobalte, `query-core` and `solid-prevent-scroll` each shrank a little.

The dev-only census does not reach the production bundle.

Traces were taken on optimized builds in `dev` mode (production runtime, dev API) on the same origin. Timings are from the action to the next frame, with long-animation-frame (LoAF) time alongside:

|                                     | Base                                                  | solid2                           |
| ----------------------------------- | ----------------------------------------------------- | -------------------------------- |
| Next photo, 20 steps (median / max) | 26 / 34 ms                                            | 16 / 21 ms, no long frames       |
| Favorite shown (median)             | 33 ms, after the server answers                       | 17 ms, before it answers         |
| Back to `year=all` (warm)           | 482 ms; 441 ms LoAF, 391 ms blocking; 627 cards built | 42 ms; 0 ms LoAF; 91 cards built |

Correctness was checked on the minified solid2 build:

- **First favorite, scrolled down:** no grid image removed, scroll held.
- **Hover preload of 8 categories:** no image removed, scroll held.
- **`year=all` scrolled to 12000 → category → Back:** same card at the same spot; worst frame 90 ms; no freeze.
- **Category grid → photo → Back:** restored exactly on the first frame.

A note for future measurements: a test that moves with `history.pushState` makes entries without `__TSR_key`, and those are never restored, so a scripted check gives a false failure. Navigate with links or the router.

---

## 5. Open questions

Kobalte, virtualizer, boundary granularity and lint strictness are decided (see Decisions at the top).

1. **RC dependencies.** _Decided 2026-11-20: wait for final releases before merging._ Router 2 and Query 6 are RCs (Query's was published 2026-11-18). Ship `solid2` on RCs, or hold the merge to `dev` until both reach 2.0.0 / 6.0.0? Recommendation: do Phases 0–3 now, merge once both are final. Phase 0 commits are valid on Solid 1, so they can be cherry-picked to `dev` at any point.

## 6. Open before merge

Items that must be resolved before the Solid 2 work counts as finished.

1. ~~**Queries keyed through `latest` can hold the screen for good (found 2026-11-20).**~~ **Resolved 2026-11-25 (13081e2, dcf5ecf).** The settled `data` in `_queryHooks.ts` read through `latest`, against Solid's guidance (`latest` on inputs, not on data), and other queries' keys were built from it.
    - **Now:** `data` is read plainly. The one place a refetch holding typing showed, the people grid, reads its filter _input_ through `latest`.
    - **What blocked plain reads before:** a card mounted mid-refetch crashed with `PENDING_ASYNC_UNTRACKED_READ`, because solid-query builds its observer from an untracked options read and the photo behind the key was pending. Each inspector card now has its own `QueryBoundary` and reads the photo tracked in a `<Show>` before it is made, so it waits in its own boundary. Pinned by `Inspector.cards.isolated.test.tsx`, which fails on the old structure. Probed in the browser: reopening a card mid-refetch (24 cycles), opening photos from the grid mid-refetch, entering categories mid-refetch, all clean.
    - **Stopgap removed:** `refetchOnWindowFocus: false`. A real tab return (stale queries plus a `visibilitychange` on `window`), with Next pressed while 1-9 refetches ran, held up for 50 cycles.
    - **Caveat:** the original hold no longer reproduced on 2026-11-25 even with the old `latest` code (52 cycles), so the probes show the new structure holds up, not that it cured the hold. If it comes back, the probe is `invalidateQueries({ refetchType: "all" })` and then navigate, comparing `__TSR_ROUTER__.state.location` with `location`.
    - **The AuthContext "canary" was a false lead.** It never measured a hold. With `isolate: false`, an earlier file had usually loaded the real `AuthContext`, so the test's `vi.mock`s never reached it and it signed in through the real Auth0 client, which never answers in jsdom. Fixed by running files that mock app modules isolated (`*.isolated.test.*`, vitest projects, guarded by `_testing/isolation.test.ts`).
    - **Upstream, still worth reporting:** solid-query 6's untracked options read at setup (`useBaseQuery.ts`, the `new Observer(...)` line) throws for a key that is pending. The boundary structure avoids it, but any new code that creates a query from data at mount must read that data tracked first.
