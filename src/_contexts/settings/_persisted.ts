import { createStore, createEffect } from "solid-js";

/*
   A settings store that keeps itself in localStorage.

   Each provider used to write and then save in the same breath -
   `setState(update); saveJson(key, state)` - which relies on the write being
   visible to the very next line. Solid 2 applies writes together at the end of
   the frame, so that save would store the settings as they were *before* the
   change, one step behind forever.

   Saving from an effect has no such timing to get right: it runs once the
   change has landed, whatever the version. It also saves once per change
   rather than once per call, and `update` is left as nothing but a write.

   Stringifying inside the effect reads every field of the store, which is what
   subscribes it to all of them - a change anywhere, nested or not, saves the
   whole thing. The first run writes back what was just loaded, which is
   harmless and leaves the stored copy in the current shape.

   The store is given a copy of `initial`: Solid 2 writes through to the object
   a store was made from, and a loader may hand back its shared defaults.
*/
// settings are data, never a function - which createStore would take for a derivation
// eslint-disable-next-line @typescript-eslint/no-unsafe-function-type -- mirrors solid's own NoFn
type NoFn<T> = T extends Function ? never : T;

export const createPersistedStore = <T extends object>(key: string, initial: T) => {
    const [state, setState] = createStore<T>(structuredClone(initial) as NoFn<T>);

    createEffect(
        () => JSON.stringify(state),
        json => localStorage.setItem(key, json)
    );

    const update = (change: Partial<T>) =>
        setState(current => {
            Object.assign(current, change);
        });

    return [state, update] as const;
};
