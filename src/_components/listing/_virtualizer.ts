import {
    createRenderEffect,
    createSignal,
    onSettled,
    untrack,
    createStore,
    reconcile
} from "solid-js";
import {
    Virtualizer,
    elementScroll,
    observeElementOffset,
    observeElementRect
} from "@tanstack/virtual-core";
import type { PartialKeys, VirtualizerOptions } from "@tanstack/virtual-core";

/*
   TEMPORARY - a stand-in for `createVirtualizer` from @tanstack/solid-virtual,
   to be deleted once that package ships a Solid 2 build.

   The published adapter imports `solid-js/store`, `createComputed` and
   `mergeProps`, none of which exist in Solid 2, so it cannot even be resolved
   there - and every grid in the app is drawn through it (see ListingSurface).
   This is the same adapter over the same core, kept to the same signature and
   behaviour, so that putting the package back is a one-line import change.
   See docs/solid2-migration-plan.md, §2.9.

   Deliberately nothing more than the adapter. The rules a listing has to
   follow - `initialOffset`, turning off scroll adjustment, waiting for a
   connected scroll element - stay with the caller, where they will still be
   needed once this is gone.

   How it works, as the package does it: the core keeps its own state and calls
   `onChange` when the window moves. The visible items are copied into a store
   reconciled by index, so a row keeps its object - and the <For> drawing it
   keeps its DOM - while only its `start` and `size` change underneath. The
   instance is handed back behind a proxy that answers the two reads a template
   makes from that store and a signal, and passes everything else through.
*/

type Options<S extends Element, I extends Element> = PartialKeys<
    VirtualizerOptions<S, I>,
    "observeElementRect" | "observeElementOffset" | "scrollToFn"
>;

export function createVirtualizer<S extends Element, I extends Element>(
    options: Options<S, I>
): Virtualizer<S, I> {
    /*
       The instance is imperative: building it, mounting it and publishing from
       it call the caller's `getScrollElement` and `initialOffset`, which read
       signals. Those are one-shot reads by design - the compute below is what
       tracks - so every call into it is made untracked rather than left to
       warn from the component body or an effect's apply.
    */
    const publish = (instance: Virtualizer<S, I>) =>
        untrack(() => {
            instance._willUpdate();
            setVirtualItems(reconcile(instance.getVirtualItems(), "index"));
            setTotalSize(instance.getTotalSize());
        });

    /*
       Spreading the caller's options reads each getter on it - `count`,
       `scrollMargin` - so in the render effect's compute below, a change to
       any of them re-applies the lot, as the package's `mergeProps` did.
    */
    const resolve = (): VirtualizerOptions<S, I> => ({
        observeElementRect,
        observeElementOffset,
        scrollToFn: elementScroll,
        ...options,
        onChange: (instance, sync) => {
            publish(instance);
            options.onChange?.(instance, sync);
        }
    });

    const instance = untrack(() => new Virtualizer<S, I>(resolve()));

    const [virtualItems, setVirtualItems] = createStore(untrack(() => instance.getVirtualItems()));
    const [totalSize, setTotalSize] = createSignal(untrack(() => instance.getTotalSize()));

    const virtualizer = new Proxy(instance, {
        get(target, property) {
            switch (property) {
                case "getVirtualItems":
                    return () => virtualItems;
                case "getTotalSize":
                    return () => totalSize();
                default:
                    return Reflect.get(target, property) as unknown;
            }
        }
    });

    onSettled(() =>
        untrack(() => {
            const unmount = instance._didMount();
            instance._willUpdate();

            return unmount;
        })
    );

    /*
       Options read in the compute; applying them publishes, which writes, so it
       waits for the apply. Deferred: the first run would only re-apply what the
       instance was built with, and that run happens inside the component body,
       where Solid 2 refuses the write.
    */
    createRenderEffect(
        resolve,
        resolved => {
            instance.setOptions(resolved);
            publish(instance);
        },
        { defer: true }
    );

    return virtualizer;
}
