import { Accessor, useContext } from "solid-js";
import { useMutation, useQueryClient } from "@tanstack/solid-query";
import { useInfiniteQuery, useQuery } from "./_queryHooks";

import { AuthContext } from "../AuthContext";
import { queryKeys } from "./_queryKeys";
import {
    PersonMediaFilter,
    peopleQueryOptions,
    personCategoriesQueryOptions,
    personMediaQueryOptions
} from "./_peopleQueries";
import { putApi, runWithAccessToken } from "./_shared";
import { patchById } from "./_cacheUtils";
import { favoriteMutationOptions } from "./_favoriteMutation";
import { IsFavoriteRequest } from "../../_models/IsFavoriteRequest";
import { Person } from "../../_models/Person";
import { Uuid } from "../../_models/Uuid";
import { MediaTypeFilter } from "../../_models/MediaFilters";

export type { PersonMediaFilter } from "./_peopleQueries";

/*
   People, as detected by the face recognition pipeline.

   The API calls the resource "persons"; the app says "people" everywhere the
   user can see, so the naming splits at this boundary and nowhere else.
*/

/*
   The whole list in one request - the API returns a few hundred at most and
   deliberately does not page it, so the picker can filter locally instead of
   spending a round trip per keystroke.

   `enabled` is for callers that only sometimes need the list - the face
   overlay mounts with every photo but fetches nothing until switched on.
*/
export const usePeople = (enabled?: Accessor<boolean>) => {
    const [, { getToken }] = useContext(AuthContext);

    return useQuery(() => ({
        ...peopleQueryOptions(getToken),
        enabled: enabled?.() ?? true
    }));
};

/*
   Accessors, so moving to another person - or narrowing to favorites, or
   reshuffling - re-keys this one subscription rather than leaving the caller
   to build a replacement query. The filter belongs in the key because it
   changes which rows come back and in what order, so two filters must not
   share a cache entry.
*/
export const usePersonMedia = (
    id: Accessor<Uuid | undefined>,
    filter: Accessor<PersonMediaFilter>
) => {
    const [, { getToken }] = useContext(AuthContext);

    return useInfiniteQuery(() => {
        const person = id();

        return { ...personMediaQueryOptions(getToken, person!, filter()), enabled: !!person };
    });
};

export const usePersonCategories = (
    id: Accessor<Uuid | undefined>,
    favoritesOnly: Accessor<boolean>,
    mediaType: Accessor<MediaTypeFilter | undefined> = () => undefined
) => {
    const [, { getToken }] = useContext(AuthContext);

    return useInfiniteQuery(() => {
        const person = id();

        return {
            ...personCategoriesQueryOptions(getToken, person!, favoritesOnly(), mediaType()),
            enabled: !!person
        };
    });
};

/*
   Patched into the cached list rather than refetched - see the note in
   categories.ts for why reference stability matters to a grid keyed on
   object identity. The API answers with the updated person, but the only
   field that can have moved is the one just sent, so patching it in keeps
   every other card's reference untouched.

   The list is ordered favorites first, so the card visibly moves once this
   lands. That reordering is the point of the mark, and it is why this does
   not try to hold the card still.
*/
export const usePersonFavorite = () => {
    const [, { getToken }] = useContext(AuthContext);
    const queryClient = useQueryClient();

    const options = favoriteMutationOptions<Person>({
        post: (req: IsFavoriteRequest<Person>) =>
            runWithAccessToken(getToken, accessToken =>
                putApi(accessToken, `persons/${req.item.id}/favorite`, {
                    isFavorite: req.isFavorite
                })
            ),
        apply: (id, isFavorite) =>
            queryClient.setQueryData<Person[]>(queryKeys.people.all(), prev =>
                prev ? patchById(prev, id, { isFavorite }) : prev
            )
    });

    return useMutation(() => options);
};
