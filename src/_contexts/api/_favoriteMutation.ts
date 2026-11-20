import { onFlush } from "solid-js";

import { pulseFavorite } from "../../_components/icon/_favoritePulse";
import { showIsFavorite } from "../../_components/icon/_shownFavorite";
import { showNotice } from "../../_components/notice/notices";
import { IsFavoriteRequest } from "../../_models/IsFavoriteRequest";
import { Uuid } from "../../_models/Uuid";

export const FAVORITE_NOT_SAVED = "That favorite could not be saved, so it has been put back.";

/*
   A favorite toggle that shows itself at once, rather than a round trip later.

   solid-query runs each `mutate` as a Solid action, which holds everything
   written inside it - the query caches included - until the server answers.
   So the click is shown through an optimistic overlay instead (see
   `_shownFavorite`), and the caches are patched when the answer comes, in the
   same frame the overlay drops away. A refusal needs no rollback: the overlay
   drops and the caches were never touched. It does need saying - a heart
   quietly flipping back would read as a fault of the page.

   The pulse is the click's, so it is let out of the action's hold.

   Two clicks in quick succession are two requests in flight. Only the item's
   latest click may report a failure or write the caches; an earlier one that
   was saved leaves its value for the latest to fall back to if that is
   refused. solid-query hands these callbacks the request but not what
   `onMutate` returned, so the request itself is what tells the clicks apart.

   The clicks in flight are kept here, for every screen at once: each screen
   makes a mutation of its own, and a photo favorited from the grid and again
   from its shortcut is still one item with one latest click. Photos,
   categories and people are told apart by their ids, which never collide.
*/
const inFlight = new Map<Uuid, { latest: IsFavoriteRequest<{ id: Uuid }>; saved?: boolean }>();

const isLatest = (request: IsFavoriteRequest<{ id: Uuid }>) =>
    inFlight.get(request.item.id)?.latest === request;

export const favoriteMutationOptions = <T extends { id: Uuid }>(options: {
    post: (request: IsFavoriteRequest<T>) => Promise<Response>;
    // writes the flag into every cache that holds the item
    apply: (id: Uuid, isFavorite: boolean) => void;
}) => {
    return {
        mutationFn: options.post,
        onMutate: (request: IsFavoriteRequest<T>) => {
            const id = request.item.id;

            inFlight.set(id, { ...inFlight.get(id), latest: request });
            showIsFavorite(id, request.isFavorite);
            onFlush(() => pulseFavorite(id));
        },
        onSuccess: (_response: Response, request: IsFavoriteRequest<T>) => {
            const entry = inFlight.get(request.item.id);

            if (!entry) {
                return;
            }

            if (isLatest(request)) {
                options.apply(request.item.id, request.isFavorite);
                inFlight.delete(request.item.id);
            } else {
                entry.saved = request.isFavorite;
            }
        },
        onError: (_error: Error, request: IsFavoriteRequest<T>) => {
            const entry = inFlight.get(request.item.id);

            if (!entry || !isLatest(request)) {
                return;
            }

            // an earlier click got through, and the caches have not been told
            if (entry.saved !== undefined) {
                options.apply(request.item.id, entry.saved);
            }

            inFlight.delete(request.item.id);
            showNotice(FAVORITE_NOT_SAVED);
        }
    };
};
