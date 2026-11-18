import { createEffect, onCleanup, untrack } from "solid-js";

/*
   TEMPORARY - Solid 2's `createEffect(compute, apply, options)`, written on
   Solid 1, so that effects can take the 2.0 shape now and be tested on the
   version that ships today. When the app moves to Solid 2, every import of
   this becomes `import { createEffect } from "solid-js"` and this file is
   deleted. See docs/solid2-migration-plan.md, Phase 0.

   - `compute` is the only part that tracks. What it reads is what the effect
     depends on - the dependency list `on(...)` used to give.
   - `apply` runs untracked with the new value and the previous one, and may
     return a cleanup, which runs before the next `apply` and on disposal.
   - No comparison, exactly as in 2.0: whenever `compute` re-runs, `apply`
     runs, even with an equal value. To act only on a real change, make
     `compute` read a memo - its equality check is what stops the re-run.
   - `defer` skips the first `apply`, acting only on changes.
*/
export function createSplitEffect<T>(
    compute: () => T,
    apply: (value: T, previous: T | undefined) => void | (() => void),
    options?: { defer?: boolean }
): void {
    let skip = options?.defer ?? false;
    let previous: T | undefined;

    createEffect(() => {
        const value = compute();

        if (skip) {
            skip = false;
            previous = value;

            return;
        }

        const cleanup = untrack(() => apply(value, previous));

        previous = value;

        // only a function is a cleanup - an arrow that happens to return a setter's value is not
        if (typeof cleanup === "function") {
            onCleanup(cleanup);
        }
    });
}
