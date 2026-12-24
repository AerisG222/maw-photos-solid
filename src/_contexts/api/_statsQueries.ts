import { queryOptions } from "@tanstack/solid-query";

import { queryApi, runWithAccessToken } from "./_shared";
import { queryKeys } from "./_queryKeys";
import { GetToken } from "./_configQueries";
import { YearStat } from "../../_models/YearStat";
import { CategoryStat } from "../../_models/CategoryStat";
import { AdminSummary } from "../../_models/AdminSummary";
import { GpsOverrideReview } from "../../_models/GpsOverrideReview";

/*
   The query definitions for statistics: key, fetch and freshness together, shared
   by the hooks that screens read through and by the route loaders that start
   the same queries before a screen exists. One definition, so a loader warms
   exactly the cache entry the screen then reads, and trusts it for exactly as
   long.
*/

export const fetchStatsByYear = async (getToken: GetToken) =>
    runWithAccessToken(getToken, accessToken => queryApi<YearStat[]>(accessToken, "stats"));

export const fetchStatsForYear = async (getToken: GetToken, year: number) =>
    runWithAccessToken(getToken, accessToken =>
        queryApi<CategoryStat[]>(accessToken, `stats/${year}`)
    );

export const fetchAdminSummary = async (getToken: GetToken) =>
    runWithAccessToken(getToken, accessToken => queryApi<AdminSummary>(accessToken, "stats/admin"));

export const fetchGpsOverrideReview = async (getToken: GetToken) =>
    runWithAccessToken(getToken, accessToken =>
        queryApi<GpsOverrideReview[]>(accessToken, "stats/gps-overrides")
    );

export const statsByYearQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.stats.all(),
        queryFn: () => fetchStatsByYear(getToken),
        staleTime: 15 * 60 * 1000
    });

export const statsForYearQueryOptions = (getToken: GetToken, year: number) =>
    queryOptions({
        queryKey: queryKeys.stats.year(year),
        queryFn: () => fetchStatsForYear(getToken, year),
        staleTime: 15 * 60 * 1000
    });

// short-lived, unlike the others: it is for watching the jobs work through what is waiting
export const adminSummaryQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.stats.admin(),
        queryFn: () => fetchAdminSummary(getToken),
        staleTime: 30 * 1000
    });

// short-lived too: it is worked down a category at a time
export const gpsOverrideReviewQueryOptions = (getToken: GetToken) =>
    queryOptions({
        queryKey: queryKeys.stats.gpsOverrides(),
        queryFn: () => fetchGpsOverrideReview(getToken),
        staleTime: 30 * 1000
    });
