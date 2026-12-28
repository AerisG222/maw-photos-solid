import { SearchSchemaInput } from "@tanstack/solid-router";

import { MediaFilters, isFlagSet, validateMediaFilters } from "../_models/MediaFilters";

export interface CategoriesSearch extends MediaFilters {
    // one year, or every year; absent means whatever was chosen last
    year?: number | "all";
    // offered to gps editors: categories with a photo that has no location
    noGps?: boolean;
    // only for those who share the library: categories holding a restricted photo
    restricted?: boolean;
    // offered to those who may make categories, or own some: only their own categories
    mine?: boolean;
    // the same people: categories nobody can see yet, or with nothing in them
    drafts?: boolean;
    // categories with photos on their way in that concern the reader
    pending?: boolean;
}

// everything but the year, which is on the page rather than in the filter menu
export type CategoryFilters = Omit<CategoriesSearch, "year">;

export const categoryFiltersOf = ({
    f,
    t,
    noGps,
    restricted,
    mine,
    drafts,
    pending
}: CategoryFilters): CategoryFilters => ({
    f,
    t,
    noGps,
    restricted,
    mine,
    drafts,
    pending
});

/*
   What the listing is narrowed to, as the address says it. A year arrives as
   text - "2026" - and leaves as a number; anything that is neither a year nor
   "all" is dropped rather than reaching the listing.
*/
export const validateCategoriesSearch = (
    search: CategoriesSearch & SearchSchemaInput
): CategoriesSearch => {
    // typed as what a link may pass; the address bar can hold anything
    const raw = search as unknown as Record<string, unknown>;
    const result: CategoriesSearch = validateMediaFilters(raw);

    const year = typeof raw.year === "number" ? raw.year : parseInt(String(raw.year), 10);

    if (raw.year === "all") {
        result.year = "all";
    } else if (Number.isInteger(year)) {
        result.year = year;
    }

    if (isFlagSet(raw.noGps)) {
        result.noGps = true;
    }

    if (isFlagSet(raw.restricted)) {
        result.restricted = true;
    }

    if (isFlagSet(raw.mine)) {
        result.mine = true;
    }

    if (isFlagSet(raw.drafts)) {
        result.drafts = true;
    }

    if (isFlagSet(raw.pending)) {
        result.pending = true;
    }

    return result;
};

/*
   The year an address asks for, if it is one. The router lays the validated
   search over the raw one, so a year the validator dropped - `?year=soon` -
   comes straight back, and was listed, asked of the API and saved as the year
   to open on next time.
*/
export const addressedYear = (search: CategoriesSearch): CategoriesSearch["year"] =>
    validateCategoriesSearch(search as Parameters<typeof validateCategoriesSearch>[0]).year;
