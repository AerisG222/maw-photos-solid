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
import { CategoryRolesRequest } from "../../_models/CategoryRolesRequest";
import { favoriteMutationOptions } from "./_favoriteMutation";
import { patchById } from "./_cacheUtils";
import { queryKeys, queryKeyMatches } from "./_queryKeys";
import { MediaFilters } from "../../_models/MediaFilters";
import { GetToken } from "./_configQueries";
import {
    categoriesForYearQueryOptions,
    categoryMediaGpsQueryOptions,
    categoryMediaQueryOptions,
    categoryQueryOptions,
    yearsQueryOptions
} from "./_categoryQueries";

const useToken = () => useContext(AuthContext)[1].getToken;

const fetchCategoriesWithoutGpsForYear = async (getToken: GetToken, year: number) =>
    runWithAccessToken(getToken, async accessToken => {
        const categoryIds = await queryApi<Uuid[]>(accessToken, `categories/years/${year}/no-gps`);

        return { year, categoryIds };
    });

const fetchCategorySearch = async (
    getToken: GetToken,
    query: string,
    startOffset: number,
    filters: MediaFilters
): Promise<SearchResults<Category> | undefined> => {
    if (!query) {
        return undefined;
    }

    return runWithAccessToken(getToken, async accessToken => {
        const searchResults = await queryApi<SearchResults<CategoryDto>>(
            accessToken,
            `categories/search?s=${encodeURI(query)}&o=${startOffset}${filters.f ? "&f=true" : ""}${filters.t ? `&t=${filters.t}` : ""}`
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

const withoutGpsForYear = (getToken: GetToken, year: number) => ({
    queryKey: queryKeys.categories.withoutGpsForYear(year),
    queryFn: () => fetchCategoriesWithoutGpsForYear(getToken, year),
    staleTime: 1 * 60 * 1000
});

// an empty accessor result means no queries at all, which is how callers
// switch this off rather than fetching data nothing will read
export const useCategoriesWithoutGpsForYears = (years: Accessor<number[]>) => {
    const getToken = useToken();

    return useQueries(() => ({
        queries: years().map(year => withoutGpsForYear(getToken, year))
    }));
};

export const useCategoriesWithoutGpsForYear = (year: Accessor<number>) => {
    const getToken = useToken();

    return useQuery(() => {
        const wanted = year();

        return { ...withoutGpsForYear(getToken, wanted), enabled: wanted > 0 };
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

        return { ...categoryMediaQueryOptions(getToken, category!), enabled: !!category };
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
   invalidating and refetching.

   Refetching replaced every Category object in the list, and because Solid's
   <For> keys on reference that rebuilt every tile in the grid for a
   one-field change. Rewriting only the matching entry - and returning the
   previous array untouched when there is no match - keeps every other item's
   reference stable, so the DOM for those tiles is left alone.
*/
export const useCategoryFavorite = () => {
    const getToken = useToken();
    const queryClient = useQueryClient();

    const apply = (id: Uuid, isFavorite: boolean) => {
        const patchOne = (categories: Category[]) => patchById(categories, id, { isFavorite });

        // the per-year lists behind the category grid and list views. Matching on
        // a predicate rather than deriving the year keeps this correct no matter
        // which bucket the category is filed under; untouched years keep their
        // exact previous value, so nothing downstream re-renders for them.
        queryClient.setQueriesData<CategoriesForYearResult>(
            {
                predicate: query => queryKeyMatches.categoriesForAnyYear(query.queryKey)
            },
            prev => {
                if (!prev) {
                    return prev;
                }

                const categories = patchOne(prev.categories);

                return categories === prev.categories ? prev : { ...prev, categories };
            }
        );

        // any search results currently held. `fetchCategorySearch` yields
        // undefined for an empty query, so a page is not guaranteed to be there
        queryClient.setQueriesData<InfiniteData<SearchResults<Category> | undefined>>(
            {
                predicate: query => queryKeyMatches.categorySearch(query.queryKey)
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
        }
    }));
};

/*
   Admin only, and answered 403 to anyone else - asked only from a screen
   already behind an admin check.
*/
export const useCategoryRoles = (id: Accessor<Uuid | undefined>) => {
    const getToken = useToken();

    return useQuery(() => {
        const categoryId = id();

        return {
            queryKey: queryKeys.categories.roles(categoryId),
            queryFn: () =>
                runWithAccessToken(getToken, accessToken =>
                    queryApi<string[]>(accessToken, `categories/${categoryId}/roles`)
                ),
            enabled: !!categoryId,
            staleTime: 15 * 60 * 1000
        };
    });
};

/*
   Answers with the roles as stored, which is what the screen then shows.

   Nothing else this admin has cached moves. The server refuses a change
   that would hide the category from them, so their own listings are
   unchanged; who else now sees it is not something this client holds.
*/
export const useSetCategoryRoles = () => {
    const getToken = useToken();
    const queryClient = useQueryClient();

    return useMutation(() => ({
        mutationFn: (req: CategoryRolesRequest) =>
            runWithAccessToken(getToken, async accessToken => {
                const response = await putApi(accessToken, `categories/${req.categoryId}/roles`, {
                    roles: req.roles
                });

                return (await response.json()) as string[];
            }),
        onSuccess: (roles: string[], req: CategoryRolesRequest) => {
            queryClient.setQueryData(queryKeys.categories.roles(req.categoryId), roles);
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
