import { Accessor, useContext } from "solid-js";
import { QueryClient, useMutation, useQueryClient } from "@tanstack/solid-query";
import { useInfiniteQuery, useQueries, useQuery } from "./_queryHooks";

import { AuthContext } from "../AuthContext";
import { queryKeys, queryKeyMatches } from "./_queryKeys";
import {
    PlaceFilter,
    PlaceMediaFilter,
    mediaPlacesQueryOptions,
    placeAncestorsQueryOptions,
    placeCategoriesQueryOptions,
    placeMediaQueryOptions,
    placeQueryOptions,
    placesQueryOptions
} from "./_placesQueries";
import { deleteApi, postApi, putApi, runWithAccessToken } from "./_shared";
import { patchById } from "./_cacheUtils";
import { Place } from "../../_models/Place";
import {
    MergePlacesRequest,
    SetPlaceCoverRequest,
    SetPlaceParentRequest
} from "../../_models/PlaceRequest";
import { Uuid } from "../../_models/Uuid";
import { MediaTypeFilter } from "../../_models/MediaFilters";

export type { PlaceFilter, PlaceMediaFilter } from "./_placesQueries";

/*
   Places, and the administration of them.

   The reads serve browsing; the writes are the admin surface - a hand picked
   cover, and the two corrections for a tree that is only ever as good as the
   geocoder that derived it.
*/

const useToken = () => useContext(AuthContext)[1].getToken;

export const usePlaces = (filter: Accessor<PlaceFilter>) => {
    const getToken = useToken();

    return useQuery(() => placesQueryOptions(getToken, filter()));
};

export const usePlace = (id: Accessor<Uuid | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const place = id();

        return { ...placeQueryOptions(getToken, place!), enabled: !!place };
    });
};

/*
   Several places at once, by id - the chain above the one being looked at.

   Keyed exactly as `usePlace` keys a single place, which is the point:
   drilling down reads each level on the way through, so walking back up finds
   the whole chain already cached and only a deep link pays for it - at most
   two small requests, since the tree is three deep.
*/
export const usePlacesById = (ids: Accessor<Uuid[]>) => {
    const getToken = useToken();

    return useQueries(() => ({ queries: ids().map(id => placeQueryOptions(getToken, id)) }));
};

export const usePlaceAncestors = (id: Accessor<Uuid | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const place = id();

        return { ...placeAncestorsQueryOptions(getToken, place!), enabled: !!place };
    });
};

export const usePlaceMedia = (
    id: Accessor<Uuid | undefined>,
    filter: Accessor<PlaceMediaFilter>
) => {
    const getToken = useToken();

    return useInfiniteQuery(() => {
        const place = id();

        return { ...placeMediaQueryOptions(getToken, place!, filter()), enabled: !!place };
    });
};

/*
   Empty is a real answer here, not a failure: a photograph with no location,
   one never geocoded, and one the caller cannot see all come back the same
   way, which is what stops this being a probe for either.
*/
export const useMediaPlaces = (mediaId: Accessor<Uuid | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const media = mediaId();

        return { ...mediaPlacesQueryOptions(getToken, media!), enabled: !!media };
    });
};

export const usePlaceCategories = (
    id: Accessor<Uuid | undefined>,
    favoritesOnly: Accessor<boolean>,
    mediaType: Accessor<MediaTypeFilter | undefined> = () => undefined
) => {
    const getToken = useToken();

    return useInfiniteQuery(() => {
        const place = id();

        return {
            ...placeCategoriesQueryOptions(getToken, place!, favoritesOnly(), mediaType()),
            enabled: !!place
        };
    });
};

/*
   A cover changes one place and nothing about the shape of the tree, so the
   listings holding it are patched rather than refetched - see the note in
   _cacheUtils for why a tile's object identity is worth preserving. The url
   carries a `?v=` stamped when the cover was published, so the new image is
   fetched rather than the replaced one being served from cache.
*/
const applyPlaceCover = (queryClient: QueryClient, place: Place) => {
    queryClient.setQueryData<Place>(queryKeys.places.detail(place.id), place);

    queryClient.setQueriesData<Place[]>(
        {
            predicate: query =>
                queryKeyMatches.placeList(query.queryKey) ||
                // the sidebar publishes covers from the media it is showing,
                // so its chain holds the same places the admin listings do
                queryKeyMatches.mediaPlaces(query.queryKey)
        },
        prev =>
            prev
                ? patchById(prev, place.id, {
                      coverUrl: place.coverUrl,
                      coverMediaId: place.coverMediaId
                  })
                : prev
    );
};

/*
   Merging and re-parenting move media between places and can empty a place
   out of the listing entirely, so every count and every membership on screen
   is now suspect - there is nothing to patch, and the whole area is dropped
   instead.

   Deliberately not awaited: an `onSuccess` that returns a promise holds the
   mutation open until it settles, which would leave a dialog sitting there
   after the work it was waiting on had already succeeded.
*/
const invalidatePlaces = (queryClient: QueryClient) => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.places.all() });

    // a merged place can be the one a media's chain named, so those go too
    void queryClient.invalidateQueries({
        predicate: query => queryKeyMatches.mediaPlaces(query.queryKey)
    });
};

/*
   Every write answers with the place as it now stands, so a screen shows the
   result of what it just did rather than re-reading it.
*/
const usePlaceWrite = <T>(
    write: (accessToken: string, req: T) => Promise<Response>,
    then: (queryClient: QueryClient, place: Place) => void
) => {
    const getToken = useToken();
    const queryClient = useQueryClient();

    return useMutation(() => ({
        mutationFn: (req: T) =>
            runWithAccessToken(
                getToken,
                async accessToken => (await (await write(accessToken, req)).json()) as Place
            ),
        onSuccess: (place: Place) => then(queryClient, place)
    }));
};

export const useSetPlaceCover = () =>
    usePlaceWrite(
        (accessToken, req: SetPlaceCoverRequest) =>
            putApi(accessToken, `places/${req.placeId}/cover`, { mediaId: req.mediaId }),
        applyPlaceCover
    );

export const useClearPlaceCover = () =>
    usePlaceWrite(
        (accessToken, placeId: Uuid) => deleteApi(accessToken, `places/${placeId}/cover`),
        applyPlaceCover
    );

export const useMergePlaces = () =>
    usePlaceWrite(
        (accessToken, req: MergePlacesRequest) =>
            postApi(accessToken, `places/${req.placeId}/merge`, { sourceId: req.sourceId }),
        invalidatePlaces
    );

export const useSetPlaceParent = () =>
    usePlaceWrite(
        (accessToken, req: SetPlaceParentRequest) =>
            putApi(accessToken, `places/${req.placeId}/parent`, { parentId: req.parentId }),
        invalidatePlaces
    );
