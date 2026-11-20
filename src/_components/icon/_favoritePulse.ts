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
/*
   Each click is a pulse of its own, so clicking the same heart again pops it
   again. Which pulses have been taken is kept outside the reactive graph: a
   heart learns of its pulse where it tracks, and takes it in its effect's
   other half, where reading the signal again would be a read nothing follows.
*/
export interface FavoritePulse {
    id: Uuid;
}

// in a root of its own, as it belongs to no one component
const [latest, setLatest] = createRoot(() => createSignal<FavoritePulse>());
const taken = new WeakSet<FavoritePulse>();

// called from the favorite mutation as it shows the change - see favoriteMutationOptions
export const pulseFavorite = (id: Uuid) => setLatest({ id });

// the latest pulse, if it is for this item - for a heart to ask where it tracks
export const favoritePulseFor = (id: Uuid | undefined) => {
    const pulse = latest();

    return id !== undefined && pulse?.id === id ? pulse : undefined;
};

// true exactly once per pulse, for the first heart to take it
export const takeFavoritePulse = (pulse: FavoritePulse | undefined) => {
    if (!pulse || taken.has(pulse)) {
        return false;
    }

    taken.add(pulse);

    return true;
};
