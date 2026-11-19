import { createMemo } from "solid-js";

import { Category } from "../../_models/Category";
import { useCategoriesContext } from "../../_contexts/api/CategoriesContext";
import { Uuid } from "../../_models/Uuid";
import { suspending } from "../../_contexts/api/_queryHooks";
import { useMediaContext } from "../../_contexts/api/MediaContext";
import { countCategoryFilters, filterCategories } from "../_filters";
import { useCleanCategoriesSearch } from "./useCategoryFilters";
import { useCategoryYear } from "./useCategoryYear";

export const useCategoriesByYear = () => {
    const year = useCategoryYear();
    const filters = useCleanCategoriesSearch();
    const {
        yearsQuery,
        categoriesForAllYearsQuery,
        categoriesWithoutGpsForAllYearsQuery,
        setIsFavoriteMutation
    } = useCategoriesContext();
    const { restrictedMediaQuery } = useMediaContext();

    const years = yearsQuery();

    /*
       Which years the grid is asking for. Previously this drove a
       `createResource` whose fetcher called `useQueries`, which meant a fresh
       batch of ~30 query observers was created - outside any owner, so never
       disposed - every time the filter changed. Feeding an accessor to
       `useQueries` instead keeps a single subscription that re-targets itself.
    */
    const yearsToLoad = () => {
        const listed = year();

        if (listed === "all") {
            return years.isSuccess ? years.data : [];
        }

        return [listed];
    };

    /*
       Only the missing-gps filter consumes this, and it is admin-only. Handing
       back an empty list switches the queries off entirely - without it, every
       visit to the categories page fired one no-gps request per year, around
       thirty of them, for a result nothing was going to read.
    */
    const gpsYearsToLoad = () => (filters().noGps ? yearsToLoad() : []);

    const allCategories = categoriesForAllYearsQuery(yearsToLoad);
    const categoryIdsWithoutGps = categoriesWithoutGpsForAllYearsQuery(gpsYearsToLoad);

    /*
       One library-wide call rather than one per year: restrictions are rare,
       so the whole list is small. Only asked while the admin-only filter is on.
    */
    const restricted = restrictedMediaQuery(() => !!filters().restricted);

    /*
       Each filter holds the screen back until its own data is in, rather than
       showing every category and then shrinking. A year left with nothing is
       dropped while filtering, rather than a heading over an empty space.

       Every query is read through `suspending`, so this is for a QueryBoundary:
       until the years, each year's categories and whatever the filters need have
       all landed it waits, and any of them failing is the boundary's to show -
       and its retry runs the one that failed. The year list is waited on too,
       for "all": until it lands there are no years to ask for, and an empty
       listing would read as a library with nothing in it.
    */
    const categoriesToDisplay = createMemo(() => {
        if (year() === "all") {
            void suspending(years).data;
        }

        const withoutGps = filters().noGps
            ? new Map(
                  categoryIdsWithoutGps.map(result => {
                      const { data } = suspending(result);

                      return [data.year, data.categoryIds] as const;
                  })
              )
            : undefined;

        const restrictedCategoryIds = new Set<Uuid>(
            filters().restricted ? suspending(restricted).data.map(r => r.categoryId) : []
        );
        const isFiltering = countCategoryFilters(filters()) > 0;

        return allCategories.reduce<Record<number, Category[]>>((acc, result) => {
            const { data } = suspending(result);
            const categories = filterCategories(
                data.categories,
                filters(),
                withoutGps?.get(data.year),
                restrictedCategoryIds
            );

            if (categories.length > 0 || !isFiltering) {
                acc[data.year] = categories;
            }

            return acc;
        }, {});
    });

    // filtered down to nothing, rather than a library with nothing in it
    const noMatches = () =>
        Object.keys(categoriesToDisplay()).length === 0 && countCategoryFilters(filters()) > 0;

    /*
       What the listing is an answer to. Another year, or a filter that needs data
       of its own, is another answer - its skeleton rather than the last one's
       categories. The other filters only narrow what is already here.
    */
    const answers = () => [year(), !!filters().noGps, !!filters().restricted];

    return { categoriesToDisplay, noMatches, answers, setIsFavoriteMutation };
};
