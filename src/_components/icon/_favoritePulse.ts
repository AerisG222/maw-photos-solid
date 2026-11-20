import { createRoot, createSignal } from "solid-js";

import { Uuid } from "../../_models/Uuid";

/*
   Which item was just marked or unmarked, if any - set as the heart is
   clicked, since the change is shown then rather than once it is saved.

   This is not a value watch inside FavoriteIcon. In the detail view the icon
   is reused across navigation, so watching the value there would fire when a
   different photo is swapped in rather than when anything was clicked, and a
   tile drawn again would mount with the new value and nothing to compare it
   against. Routing the signal through the mutation ties the pop to the click
   itself.
*/
// in a root of its own, as it belongs to no one component - and goes in Phase 4 of the Solid 2 plan
const [pending, setPending] = createRoot(() => createSignal<Uuid | undefined>());

// called from the favorite mutation as it shows the change - see favoriteMutationOptions
export const pulseFavorite = (id: Uuid) => setPending(id);

/*
   Whether a pulse is waiting for this item, without taking it. An icon asks
   this where it tracks and claims in its effect's other half: claiming writes,
   and Solid 2 allows writes only there.
*/
export const isFavoritePulsePending = (id: Uuid | undefined) =>
    id !== undefined && pending() === id;

// true exactly once, for the first icon matching the saved item
export const claimFavoritePulse = (id: Uuid | undefined) => {
    if (id !== undefined && pending() === id) {
        setPending(undefined);

        return true;
    }

    return false;
};
