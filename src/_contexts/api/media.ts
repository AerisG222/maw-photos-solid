import { Accessor, useContext } from "solid-js";
import {
    InfiniteData,
    QueryClient,
    QueryKey,
    useMutation,
    useQueryClient
} from "@tanstack/solid-query";
import { useInfiniteQuery, useQuery } from "./_queryHooks";

import { AuthContext } from "../AuthContext";
import { deleteApi, postApi, putApi, queryApi, runWithAccessToken } from "./_shared";
import { Media } from "../../_models/Media";
import { SearchResults } from "../../_models/SearchResults";
import { AddCommentRequest } from "../../_models/AddCommentRequest";
import { Uuid } from "../../_models/Uuid";
import { IsFavoriteRequest } from "../../_models/IsFavoriteRequest";
import { GpsOverrideRequest } from "../../_models/GpsOverrideRequest";
import { BulkGpsOverrideRequest } from "../../_models/BulkGpsOverrideRequest";
import { BulkClearGpsOverrideRequest } from "../../_models/BulkClearGpsOverrideRequest";
import { MediaRolesRequest } from "../../_models/MediaRolesRequest";
import { BulkMediaRolesRequest } from "../../_models/BulkMediaRolesRequest";
import { BulkClearMediaRolesRequest } from "../../_models/BulkClearMediaRolesRequest";
import { RestrictedMedia } from "../../_models/RestrictedMedia";
import { favoriteMutationOptions } from "./_favoriteMutation";
import { patchById } from "./_cacheUtils";
import {
    commentsQueryOptions,
    facesQueryOptions,
    gpsQueryOptions,
    mediaRolesQueryOptions,
    metadataQueryOptions,
    randomMediaQueryOptions
} from "./_mediaQueries";
import { queryKeys, queryKeyMatches } from "./_queryKeys";

const useToken = () => useContext(AuthContext)[1].getToken;

export const useRandomMedia = (count: number) => {
    const getToken = useToken();

    return useInfiniteQuery(() => ({
        ...randomMediaQueryOptions(getToken, count),
        enabled: count > 0
    }));
};

export const useMedia = (id: Accessor<Uuid | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const mediaId = id();

        return {
            queryKey: queryKeys.media.detail(mediaId),
            queryFn: () =>
                runWithAccessToken(getToken, accessToken =>
                    queryApi<Media>(accessToken, `media/${mediaId}`)
                ),
            enabled: !!mediaId,
            staleTime: 15 * 60 * 1000
        };
    });
};

export const useMetadata = (id: Accessor<Uuid>) => {
    const getToken = useToken();

    return useQuery(() => {
        const mediaId = id();

        return { ...metadataQueryOptions(getToken, mediaId), enabled: !!mediaId };
    });
};

export const useComments = (id: Accessor<Uuid>) => {
    const getToken = useToken();

    return useQuery(() => {
        const mediaId = id();

        return { ...commentsQueryOptions(getToken, mediaId), enabled: !!mediaId };
    });
};

export const useGps = (id: Accessor<Uuid>) => {
    const getToken = useToken();

    return useQuery(() => {
        const mediaId = id();

        return { ...gpsQueryOptions(getToken, mediaId), enabled: !!mediaId };
    });
};

/*
   Held for a good while: a face box is a property of the image itself, and
   the pipeline republishes rarely. A 404 or 403 - which is what an API
   without this route answers - is not retried, so an overlay that cannot be
   drawn costs one request per media item and then stays quiet.
*/
export const useFaces = (id: Accessor<Uuid | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const mediaId = id();

        return { ...facesQueryOptions(getToken, mediaId!), enabled: !!mediaId };
    });
};

/*
   Admin only, and the server answers 403 to anyone else - so these are
   only ever asked from screens already behind an admin check. The role list
   changes about as often as the people using the site do.
*/
export const useRoles = () => {
    const getToken = useToken();

    return useQuery(() => ({
        queryKey: queryKeys.roles.all(),
        queryFn: () =>
            runWithAccessToken(getToken, accessToken => queryApi<string[]>(accessToken, "roles")),
        staleTime: 60 * 60 * 1000
    }));
};

export const useMediaRoles = (id: Accessor<Uuid | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const mediaId = id();

        return { ...mediaRolesQueryOptions(getToken, mediaId!), enabled: !!mediaId };
    });
};

/*
   Every restricted media in the library - small, since restrictions are
   rare. Switched by the caller rather than on whenever an admin is signed
   in, so the categories page only asks while its filter wants it.
*/
export const useRestrictedMedia = (enabled: Accessor<boolean>) => {
    const getToken = useToken();

    return useQuery(() => ({
        queryKey: queryKeys.restrictions.library(),
        queryFn: () =>
            runWithAccessToken(getToken, accessToken =>
                queryApi<RestrictedMedia[]>(accessToken, "media/restricted")
            ),
        enabled: enabled(),
        staleTime: 5 * 60 * 1000
    }));
};

// the restricted media in one category, beside its media and gps
export const useCategoryRestrictions = (categoryId: Accessor<Uuid | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const id = categoryId();

        return {
            queryKey: queryKeys.restrictions.category(id),
            queryFn: () =>
                runWithAccessToken(getToken, accessToken =>
                    queryApi<RestrictedMedia[]>(accessToken, `categories/${id}/restrictions`)
                ),
            enabled: !!id,
            staleTime: 5 * 60 * 1000
        };
    });
};

/*
   A write to the API, and what it changes in the cache once it has landed.

   Refetches are started and not awaited. A promise returned from a mutation
   callback keeps the mutation pending until it settles, so awaiting a refetch
   leaves the control that triggered it disabled through a second round trip
   after the write already succeeded. The refetch still happens; the screen
   just stops waiting on it.
*/
const useWrite = <T, R>(
    send: (accessToken: string, req: T) => Promise<R>,
    changes: (queryClient: QueryClient) => {
        onSuccess?: (result: R, req: T) => void;
        onSettled?: (result: R | undefined, error: Error | null, req: T) => void;
    }
) => {
    const getToken = useToken();
    const callbacks = changes(useQueryClient());

    return useMutation(() => ({
        mutationFn: (req: T) => runWithAccessToken(getToken, accessToken => send(accessToken, req)),
        ...callbacks
    }));
};

const refetch = (queryClient: QueryClient, queryKey: QueryKey) =>
    void queryClient.invalidateQueries({ queryKey, refetchType: "all" });

export const useAddComment = () =>
    useWrite(
        (accessToken, req: AddCommentRequest) =>
            postApi(accessToken, `media/${req.mediaId}/comments`, { body: req.comment }),
        queryClient => ({
            onSuccess: (_response, req) =>
                refetch(queryClient, queryKeys.media.comments(req.mediaId))
        })
    );

/*
   Patch the toggled media into the caches that hold it rather than
   invalidating and refetching - see the matching note in categories.ts
   for why reference stability matters here.

   Note this deliberately does not chase `Category.teaser`, which is also a
   Media. Its `isFavorite` is never rendered - the card shows the category's
   own flag - so rewriting every category list on each media toggle would be
   churn for a value nothing reads.
*/
const applyMediaIsFavorite = (queryClient: QueryClient, id: Uuid, isFavorite: boolean) => {
    const patchOne = (media: Media[]) => patchById(media, id, { isFavorite });

    queryClient.setQueryData<Media>(queryKeys.media.detail(id), prev =>
        prev ? { ...prev, isFavorite } : prev
    );

    queryClient.setQueryData<InfiniteData<Media[] | undefined>>(queryKeys.media.random(), prev => {
        if (!prev) {
            return prev;
        }

        let changed = false;

        const pages = prev.pages.map(page => {
            if (!page) {
                return page;
            }

            const next = patchOne(page);

            if (next === page) {
                return page;
            }

            changed = true;

            return next;
        });

        return changed ? { ...prev, pages } : prev;
    });

    // the media list held for each category
    queryClient.setQueriesData<Media[]>(
        {
            predicate: query => queryKeyMatches.categoryMedia(query.queryKey)
        },
        prev => (prev ? patchOne(prev) : prev)
    );

    /*
       The feeds behind each person and clan, which hold pages of search
       results rather than plain arrays. There is one cache entry per filter,
       and an item can be favorited from any of them, so this matches on the
       shape of the key rather than naming a single feed.

       Note an item is deliberately left in place when it is un-favorited
       while the favorites filter is on: it belongs to the page that was
       fetched, and dropping it under the pointer would move everything the
       user was looking at.
    */
    queryClient.setQueriesData<InfiniteData<SearchResults<Media> | undefined>>(
        {
            predicate: query => queryKeyMatches.faceFeedMedia(query.queryKey)
        },
        prev => {
            if (!prev) {
                return prev;
            }

            let changed = false;

            const pages = prev.pages.map(page => {
                if (!page) {
                    return page;
                }

                const results = patchOne(page.results);

                if (results === page.results) {
                    return page;
                }

                changed = true;

                return { ...page, results };
            });

            return changed ? { ...prev, pages } : prev;
        }
    );
};

export const useMediaFavorite = () => {
    const getToken = useToken();
    const queryClient = useQueryClient();

    const options = favoriteMutationOptions<Media>({
        post: (req: IsFavoriteRequest<Media>) =>
            runWithAccessToken(getToken, accessToken =>
                putApi(accessToken, `media/${req.item.id}/favorite`, {
                    isFavorite: req.isFavorite
                })
            ),
        apply: (id, isFavorite) => applyMediaIsFavorite(queryClient, id, isFavorite)
    });

    return useMutation(() => options);
};

// a moved photo moves the place its category views show it in
const refetchMovedMedia = (queryClient: QueryClient, mediaId?: Uuid) => {
    refetch(queryClient, mediaId ? queryKeys.media.gps(mediaId) : queryKeys.media.all());
    refetch(queryClient, queryKeys.categories.all());
};

export const useSetGpsOverride = () =>
    useWrite(
        (accessToken, req: GpsOverrideRequest) =>
            putApi(accessToken, `media/${req.mediaId}/gps`, {
                latitude: req.latitude,
                longitude: req.longitude
            }),
        queryClient => ({
            onSettled: (_response, _error, req) => refetchMovedMedia(queryClient, req.mediaId)
        })
    );

export const useBulkGpsOverride = () =>
    useWrite(
        (accessToken, req: BulkGpsOverrideRequest) =>
            postApi(accessToken, "media/bulk-gps-override", {
                mediaIds: req.mediaIds,
                gpsCoordinate: req.gpsCoordinate
            }),
        queryClient => ({ onSettled: () => refetchMovedMedia(queryClient) })
    );

// a cleared media moves back to the place its recorded coordinate is in
export const useClearGpsOverride = () =>
    useWrite(
        (accessToken, mediaId: Uuid) => deleteApi(accessToken, `media/${mediaId}/gps`),
        queryClient => ({
            onSettled: (_response, _error, mediaId) => refetchMovedMedia(queryClient, mediaId)
        })
    );

// a POST rather than a DELETE with a body - see the route in maw-media
export const useBulkClearGpsOverride = () =>
    useWrite(
        (accessToken, req: BulkClearGpsOverrideRequest) =>
            postApi(accessToken, "media/bulk-gps-override/clear", { mediaIds: req.mediaIds }),
        queryClient => ({ onSettled: () => refetchMovedMedia(queryClient) })
    );

/*
   What a restriction moves: the restriction itself, the listings of which
   media are restricted, and - because one can hide a photo from the admin
   setting it, or bring one back - the category media this admin can see.
   The media lists are refetched rather than patched: a photo coming back
   into view is not one the cache ever held.

   A single save writes the stored list straight in, since it answers with
   it. The bulk forms do not, so they drop every held restriction instead;
   those are few - only what an admin opened.
*/
const refetchRestrictionListings = (queryClient: QueryClient) => {
    refetch(queryClient, queryKeys.restrictions.all());

    void queryClient.invalidateQueries({
        predicate: query => queryKeyMatches.categoryMedia(query.queryKey),
        refetchType: "all"
    });
};

const refetchAllRestrictions = (queryClient: QueryClient) => {
    void queryClient.invalidateQueries({
        predicate: query => queryKeyMatches.mediaRoles(query.queryKey),
        refetchType: "all"
    });

    refetchRestrictionListings(queryClient);
};

// answers with the restriction as stored, which is what the screen then shows
export const useSetMediaRoles = () =>
    useWrite(
        async (accessToken, req: MediaRolesRequest) => {
            const response = await putApi(accessToken, `media/${req.mediaId}/roles`, {
                roles: req.roles
            });

            return (await response.json()) as string[];
        },
        queryClient => ({
            onSuccess: (roles, req) => {
                queryClient.setQueryData(queryKeys.media.roles(req.mediaId), roles);
                refetchRestrictionListings(queryClient);
            }
        })
    );

export const useClearMediaRoles = () =>
    useWrite(
        (accessToken, mediaId: Uuid) => deleteApi(accessToken, `media/${mediaId}/roles`),
        queryClient => ({
            onSuccess: (_response, mediaId) => {
                queryClient.setQueryData<string[]>(queryKeys.media.roles(mediaId), []);
                refetchRestrictionListings(queryClient);
            }
        })
    );

export const useBulkSetMediaRoles = () =>
    useWrite(
        (accessToken, req: BulkMediaRolesRequest) =>
            postApi(accessToken, "media/bulk-roles", { mediaIds: req.mediaIds, roles: req.roles }),
        queryClient => ({ onSuccess: () => refetchAllRestrictions(queryClient) })
    );

// a POST rather than a DELETE with a body, as with the bulk gps clear
export const useBulkClearMediaRoles = () =>
    useWrite(
        (accessToken, req: BulkClearMediaRolesRequest) =>
            postApi(accessToken, "media/bulk-roles/clear", { mediaIds: req.mediaIds }),
        queryClient => ({ onSuccess: () => refetchAllRestrictions(queryClient) })
    );
