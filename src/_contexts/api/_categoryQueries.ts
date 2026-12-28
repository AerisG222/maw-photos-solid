import { QueryClient, queryOptions } from "@tanstack/solid-query";

import { queryApi, runWithAccessToken } from "./_shared";
import { queryKeys } from "./_queryKeys";
import { GetToken } from "./_configQueries";
import { CategoryDto, mapCategory, mapEmptyCategory } from "../../_models/Category";
import { ManagedCategory } from "../../_models/Sharing";
import { ApiError } from "./ApiError";
import { Media } from "../../_models/Media";
import { GpsDetail } from "../../_models/GpsDetail";
import { Uuid } from "../../_models/Uuid";

/*
   The query definitions for categories: key, fetch and freshness together, shared
   by the hooks that screens read through and by the route loaders that start
   the same queries before a screen exists. One definition, so a loader warms
   exactly the cache entry the screen then reads, and trusts it for exactly as
   long.
*/

export const fetchYears = async (getToken: GetToken) =>
    runWithAccessToken(getToken, accessToken =>
        queryApi<number[]>(accessToken, "categories/years")
    );

export const yearsQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.categories.years(),
        queryFn: () => fetchYears(getToken),
        staleTime: 15 * 60 * 1000
    });

export const categoriesForYearQueryOptions = (getToken: GetToken, year: number) => ({
    queryKey: queryKeys.categories.forYear(year),
    queryFn: () =>
        runWithAccessToken(getToken, async accessToken => {
            const categories = await queryApi<CategoryDto[]>(
                accessToken,
                `categories/years/${year}`
            );

            return { year, categories: categories.map(mapCategory) };
        }),
    staleTime: 1 * 60 * 1000
});

// the ids of a year's categories holding a photo with no location - the admin Missing GPS filter
export const categoriesWithoutGpsForYearQueryOptions = (getToken: GetToken, year: number) => ({
    queryKey: queryKeys.categories.withoutGpsForYear(year),
    queryFn: () =>
        runWithAccessToken(getToken, async accessToken => {
            const categoryIds = await queryApi<Uuid[]>(
                accessToken,
                `categories/years/${year}/no-gps`
            );

            return { year, categoryIds };
        }),
    staleTime: 1 * 60 * 1000
});

export const categoryQueryOptions = (getToken: GetToken, id: Uuid) => ({
    queryKey: queryKeys.categories.detail(id),
    queryFn: () =>
        runWithAccessToken(getToken, async accessToken => {
            try {
                return mapCategory(await queryApi<CategoryDto>(accessToken, `categories/${id}`));
            } catch (error) {
                if (!(error instanceof ApiError) || error.status !== 404) {
                    throw error;
                }

                // not there for anybody to look at, but it may be for the reader to look after
                return mapEmptyCategory(
                    await queryApi<ManagedCategory>(accessToken, `categories/managed/${id}`)
                );
            }
        }),
    staleTime: 5 * 60 * 1000
});

/*
   The id of a category that is not in its year's list, as it has no photos yet: null when it is
   none of those the reader looks after either. Apart from the list of those, which is asked
   again after every change to who sees what, and this is what the page is drawn from.
*/
export const unlistedCategoryQueryOptions = (getToken: GetToken, year: number, slug: string) => ({
    queryKey: queryKeys.categories.unlisted(year, slug),
    queryFn: () =>
        runWithAccessToken(getToken, async accessToken => {
            const managed = await queryApi<ManagedCategory[]>(accessToken, "categories/managed");

            return managed.find(c => c.year === year && c.slug === slug)?.id ?? null;
        }),
    staleTime: 5 * 60 * 1000
});

export const categoryMediaQueryOptions = (getToken: GetToken, id: Uuid) => ({
    queryKey: queryKeys.categories.media(id),
    queryFn: () =>
        runWithAccessToken(getToken, accessToken =>
            queryApi<Media[]>(accessToken, `categories/${id}/media`)
        ),
    staleTime: 5 * 60 * 1000
});

export const categoryMediaGpsQueryOptions = (getToken: GetToken, id: Uuid) => ({
    queryKey: queryKeys.categories.gps(id),
    queryFn: () =>
        runWithAccessToken(getToken, accessToken =>
            queryApi<GpsDetail[]>(accessToken, `categories/${id}/gps`)
        ),
    staleTime: 5 * 60 * 1000
});

/*
   A category's id from the year and slug an address names it by. The API knows
   categories by id; the year's list - almost always cached already - joins the
   two. Undefined for an address that names no category, or one that does not
   exist.
*/
export const ensureCategoryId = async (
    queryClient: QueryClient,
    getToken: GetToken,
    categoryYear: string | undefined,
    categorySlug: string | undefined
) => {
    const year = parseInt(categoryYear ?? "", 10);

    if (!Number.isInteger(year) || !categorySlug) {
        return undefined;
    }

    const forYear = await queryClient.ensureQueryData(
        categoriesForYearQueryOptions(getToken, year)
    );

    return (
        forYear.categories.find(category => category.slug === categorySlug)?.id ??
        (await queryClient.ensureQueryData(
            unlistedCategoryQueryOptions(getToken, year, categorySlug)
        )) ??
        undefined
    );
};

// the category an address names, for a route that shows one of its photos
export const prefetchAddressedCategory = async (
    queryClient: QueryClient,
    getToken: GetToken,
    categoryYear: string | undefined,
    categorySlug: string | undefined
) => {
    const id = await ensureCategoryId(queryClient, getToken, categoryYear, categorySlug);

    if (id) {
        await queryClient.prefetchQuery(categoryQueryOptions(getToken, id));
    }
};
