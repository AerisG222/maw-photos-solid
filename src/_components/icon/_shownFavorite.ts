import { createOptimisticStore, createRoot } from "solid-js";

import { Uuid } from "../../_models/Uuid";

/*
   The favorite flags clicked but not yet saved, over the ones the caches hold.

   A favorite toggle runs as a Solid action, and nothing written inside one -
   the query caches included - is seen until the server has answered. Written
   here instead, a flag is on screen as the heart is clicked. It drops away by
   itself when the action ends: on success the caches hold the same value in
   the same frame, and on failure the heart is back where the server has it,
   with nothing to roll back by hand.

   Every heart, its label and its toggle read through `shownIsFavorite`, so a
   second click toggles what the first one showed.

   In a root of its own, as it belongs to no one component.
*/
const [overlay, setOverlay] = createRoot(() =>
    createOptimisticStore<Partial<Record<Uuid, boolean>>>({})
);

export const shownIsFavorite = (item: { id: Uuid; isFavorite: boolean }) =>
    overlay[item.id] ?? item.isFavorite;

// only from inside the favorite action - see favoriteMutationOptions
export const showIsFavorite = (id: Uuid, isFavorite: boolean) => {
    setOverlay(shown => {
        shown[id] = isFavorite;
    });
};
