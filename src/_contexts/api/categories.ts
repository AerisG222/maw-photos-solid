import { Accessor, useContext } from "solid-js";
import { InfiniteData, useMutation, useQueryClient } from "@tanstack/solid-query";
import { useInfiniteQuery, useQueries, useQuery } from "./_queryHooks";
import { AuthContext } from "../AuthContext";
import { putApi, queryApi, runWithAccessToken } from "./_shared";
import { Category, CategoryDto, mapCategory } from "../../_models/Category";
import { SearchResults } from "../../_models/SearchResults";
import { Uuid } from "../../_models/Uuid";
import { CategoriesForYearResult } from "./models/CategoriesForYearResult";
import { IsFavoriteRequest } from "../../_models/IsFavoriteRequest";
import { CategoryTeaserRequest } from "../../_models/CategoryTeaserRequest";
import { CategoryGroupsRequest } from "../../_models/CategoryGroupsRequest";
import { favoriteMutationOptions } from "./_favoriteMutation";
import { patchById } from "./_cacheUtils";
import { queryKeys, queryKeyMatches } from "./_queryKeys";
import { askAgainIn, isReady } from "../../_models/utils/PreparationUtils";
import { MediaFilters } from "../../_models/MediaFilters";
import { GetToken } from "./_configQueries";
import {
    categoriesForYearQueryOptions,
    categoriesWithoutGpsForYearQueryOptions,
    categoryMediaGpsQueryOptions,
    categoryMediaQueryOptions,
    categoryQueryOptions,
    unlistedCategoryQueryOptions,
    yearsQueryOptions
} from "./_categoryQueries";

const useToken = () => useContext(AuthContext)[1].getToken;

const fetchCategorySearch = async (
    getToken: GetToken,
    query: string,
    startOffset: number,
    filters: MediaFilters
): Promise<SearchResults<Category> | undefined> => {
    if (!query) {
        return undefined;
    }

    const params: Record<string, string> = { s: query, o: startOffset.toString() };

    if (filters.f) {
        params.f = "true";
    }

    if (filters.t) {
        params.t = filters.t;
    }

    return runWithAccessToken(getToken, async accessToken => {
        const searchResults = await queryApi<SearchResults<CategoryDto>>(
            accessToken,
            "categories/search",
            params
        );

        return {
            ...searchResults,
            results: searchResults.results.map(mapCategory)
        };
    });
};

export const useYears = () => {
    const getToken = useToken();

    return useQuery(() => yearsQueryOptions(getToken));
};

/*
   Takes an accessor rather than a plain array so the options factory can be
   re-evaluated in place when the set of years changes. Called with a value,
   callers had to call this again to pick up a new list - and every call built
   a fresh batch of observers that nothing ever disposed.
*/
export const useCategoriesForYears = (years: Accessor<number[]>) => {
    const getToken = useToken();

    return useQueries(() => ({
        queries: years().map(year => categoriesForYearQueryOptions(getToken, year))
    }));
};

export const useCategoriesForYear = (year: Accessor<number>) => {
    const getToken = useToken();

    return useQuery(() => {
        const wanted = year();

        return { ...categoriesForYearQueryOptions(getToken, wanted), enabled: wanted > 0 };
    });
};

// an empty accessor result means no queries at all, which is how callers
// switch this off rather than fetching data nothing will read
export const useCategoriesWithoutGpsForYears = (years: Accessor<number[]>) => {
    const getToken = useToken();

    return useQueries(() => ({
        queries: years().map(year => categoriesWithoutGpsForYearQueryOptions(getToken, year))
    }));
};

export const useCategoriesWithoutGpsForYear = (year: Accessor<number>) => {
    const getToken = useToken();

    return useQuery(() => {
        const wanted = year();

        return {
            ...categoriesWithoutGpsForYearQueryOptions(getToken, wanted),
            enabled: wanted > 0
        };
    });
};

// one with no photos, by its address. Nothing is asked while `address` is undefined
export const useUnlistedCategory = (
    address: Accessor<{ year: number; slug: string } | undefined>
) => {
    const getToken = useToken();

    return useQuery(() => {
        const { year, slug } = address() ?? { year: 0, slug: "" };

        return { ...unlistedCategoryQueryOptions(getToken, year, slug), enabled: !!slug };
    });
};

/*
   Holds the last category while the next one loads. In feeds that walk
   across categories - a person, a clan, the random stack - the id changes
   with every photo, and without this the breadcrumb blinks out and back on
   each move. Views that stay inside one category never re-key it, so this
   does nothing there.
*/
export const useCategory = (id: Accessor<Uuid | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const category = id();

        return {
            ...categoryQueryOptions(getToken, category!),
            enabled: !!category,
            placeholderData: (previous: Category | undefined) => previous
        };
    });
};

export const useCategoryMedia = (id: Accessor<Uuid | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const category = id();

        return {
            ...categoryMediaQueryOptions(getToken, category!),
            enabled: !!category,
            // until what was uploaded can be looked at. not for the largest sizes, which may be long
            refetchInterval: query =>
                askAgainIn((query.state.data ?? []).filter(m => !isReady(m)).map(m => m.id))
        };
    });
};

export const useCategoryMediaGps = (id: Accessor<Uuid | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const category = id();

        return { ...categoryMediaGpsQueryOptions(getToken, category!), enabled: !!category };
    });
};

// accessor, so a new term re-keys this one subscription instead of the
// caller having to build a replacement query for every search
export const useCategorySearch = (
    query: Accessor<string>,
    filters: Accessor<MediaFilters> = () => ({})
) => {
    const getToken = useToken();

    return useInfiniteQuery(() => {
        const term = query();
        const filtersNow = filters();

        return {
            queryKey: queryKeys.categories.search(term, filtersNow),
            queryFn: data => fetchCategorySearch(getToken, term, data.pageParam, filtersNow),
            staleTime: 5 * 60 * 1000,
            initialPageParam: 0,
            getNextPageParam: (lastPage: SearchResults<Category> | undefined) =>
                lastPage?.hasMoreResults ? lastPage.nextOffset : undefined
        };
    });
};

/*
   Patch the toggled category into the caches that hold it rather than
   invalidating and refetching - see _cacheUtils.
*/
export const useCategoryFavorite = () => {
    const getToken = useToken();
    const queryClient = useQueryClient();

    const apply = (id: Uuid, isFavorite: boolean) => {
        const patchOne = (categories: Category[]) => patchById(categories, id, { isFavorite });

        // the per-year lists behind the category grid and list views. Matching on
        // a predicate rather than deriving the year keeps this correct no matter
        // which bucket the category is filed under
        queryClient.setQueriesData<CategoriesForYearResult>(
            {
                predicate: query => queryKeyMatches.categoriesForAnyYear(query.queryKey)
            },
            prev => prev && { ...prev, categories: patchOne(prev.categories) }
        );

        // any search results currently held, and the categories listed for each
        // person, clan and place. `fetchCategorySearch` yields undefined for an
        // empty query, so a page is not guaranteed to be there
        queryClient.setQueriesData<InfiniteData<SearchResults<Category> | undefined>>(
            {
                predicate: query =>
                    queryKeyMatches.categorySearch(query.queryKey) ||
                    queryKeyMatches.feedCategories(query.queryKey)
            },
            prev =>
                prev && {
                    ...prev,
                    pages: prev.pages.map(
                        page => page && { ...page, results: patchOne(page.results) }
                    )
                }
        );

        // the single-category query behind the detail views
        queryClient.setQueryData<Category>(queryKeys.categories.detail(id), prev =>
            prev ? { ...prev, isFavorite } : prev
        );
    };

    const options = favoriteMutationOptions<Category>({
        post: (req: IsFavoriteRequest<Category>) =>
            runWithAccessToken(getToken, accessToken =>
                putApi(accessToken, `categories/${req.item.id}/favorite`, {
                    isFavorite: req.isFavorite
                })
            ),
        apply
    });

    return useMutation(() => options);
};

export const useSetCategoryTeaser = () => {
    const getToken = useToken();
    const queryClient = useQueryClient();

    return useMutation(() => ({
        mutationFn: (req: CategoryTeaserRequest) =>
            runWithAccessToken(getToken, accessToken =>
                putApi(accessToken, `categories/${req.category.id}/teaser`, {
                    mediaId: req.media.id
                })
            ),
        /*
           Not awaited. A promise returned from a mutation callback keeps the
           mutation pending until it settles, so awaiting a refetch here leaves
           the control that triggered it disabled through a second round trip
           after the write already succeeded. The refetch still happens; the
           screen just stops waiting on it.
        */
        onSettled: (
            _response: Response | undefined,
            _error: Error | null,
            req: CategoryTeaserRequest
        ) => {
            const year = req.category.effectiveDate.getFullYear();

            void queryClient.invalidateQueries({
                queryKey: queryKeys.categories.forYear(year),
                refetchType: "all"
            });

            void queryClient.invalidateQueries({
                queryKey: queryKeys.categories.detail(req.category.id),
                refetchType: "all"
            });

            void queryClient.invalidateQueries({
                queryKey: queryKeys.categories.searchRoot(),
                refetchType: "all"
            });

            // and the categories each person, clan and place turns up in
            void queryClient.invalidateQueries({
                predicate: query => queryKeyMatches.feedCategories(query.queryKey),
                refetchType: "all"
            });
        }
    }));
};

/*
   Admin only, and answered 403 to anyone else - asked only from a screen
   already behind an admin check.
*/
export const useCategoryGroups = (id: Accessor<Uuid | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const categoryId = id();

        return {
            queryKey: queryKeys.categories.groups(categoryId),
            queryFn: () =>
                runWithAccessToken(getToken, accessToken =>
                    queryApi<Uuid[]>(accessToken, `categories/${categoryId}/groups`)
                ),
            enabled: !!categoryId,
            staleTime: 15 * 60 * 1000
        };
    });
};

/*
   Answers with the groups as stored, which is what the screen then shows.

   Nothing else this admin has cached moves. The server refuses a change
   that would hide the category from them, so their own listings are
   unchanged; who else now sees it is not something this client holds.
*/
export const useSetCategoryGroups = () => {
    const getToken = useToken();
    const queryClient = useQueryClient();

    return useMutation(() => ({
        mutationFn: (req: CategoryGroupsRequest) =>
            runWithAccessToken(getToken, async accessToken => {
                const response = await putApi(accessToken, `categories/${req.categoryId}/groups`, {
                    groups: req.groups
                });

                return (await response.json()) as Uuid[];
            }),
        onSuccess: (groups: Uuid[], req: CategoryGroupsRequest) => {
            queryClient.setQueryData(queryKeys.categories.groups(req.categoryId), groups);
        }
    }));
};

/*
   The bytes of one protected asset.

   Split from downloading because sharing wants the same thing and does
   something else with it: a download hands the blob to an anchor, a share
   hands it to the operating system. The authorization is the part worth
   having in one place - a category download only takes a bearer token, which
   is why neither can be done with a plain link.
*/
const fetchFile = async (getToken: GetToken, url: string) =>
    runWithAccessToken(getToken, async accessToken => {
        const response = await fetch(url, {
            method: "GET",
            mode: "cors",
            cache: "no-cache",
            headers: {
                Authorization: `Bearer ${accessToken}`
            },
            referrerPolicy: "no-referrer"
        });

        if (!response.ok) {
            throw new Error(`Failed to fetch file: HTTP ${response.status}`);
        }

        return response.blob();
    });

export const useFetchFile = () => {
    const getToken = useToken();

    return (url: string) => fetchFile(getToken, url);
};

export const useDownloadFile = () => {
    const getToken = useToken();

    return (url: string, fileName: string) =>
        fetchFile(getToken, url).then(blob => {
            const objectUrl = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = objectUrl;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(objectUrl);
        });
};
