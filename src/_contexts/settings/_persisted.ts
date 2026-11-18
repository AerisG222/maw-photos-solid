import { createStore } from "solid-js/store";
import { createSplitEffect } from "../../_reactivity/createSplitEffect";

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
*/
export const createPersistedStore = <T extends object>(key: string, initial: T) => {
    const [state, setState] = createStore<T>(initial);

    createSplitEffect(
        () => JSON.stringify(state),
        json => localStorage.setItem(key, json)
    );

    // the updater form, because it is also the one Solid 2 accepts
    const update = (change: Partial<T>) => setState(current => ({ ...current, ...change }));

    return [state, update] as const;
};
