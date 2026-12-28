import { createMemo, mapArray, useContext } from "solid-js";

import {
    useCategoriesForYears,
    useCategoriesWithoutGpsForYears,
    useCategoryFavorite,
    useYears
} from "../../_contexts/api/categories";
import { suspending } from "../../_contexts/api/_queryHooks";
import { useRestrictedMedia } from "../../_contexts/api/media";
import { useManagedCategories, useSubmissions } from "../../_contexts/api/sharing";
import { AuthContext } from "../../_contexts/AuthContext";
import { CategoryMarksContext } from "../../_contexts/CategoryMarksContext";
import { isMine, isUnfinished } from "../../_models/Sharing";
import { countPending } from "../../_models/Submission";
import { ListedCategory, countCategoryFilters, filterCategories } from "../_filters";
import { useCleanCategoriesSearch } from "./useCategoryFilters";
import { useCategoryYear } from "./useCategoryYear";

export const useCategoriesByYear = () => {
    const [auth] = useContext(AuthContext);
    const marks = useContext(CategoryMarksContext);
    const year = useCategoryYear();
    const filters = useCleanCategoriesSearch();
    const setIsFavoriteMutation = useCategoryFavorite();

    const years = useYears();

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
       Only the missing-gps filter consumes this, and few are offered it. Handing
       back an empty list switches the queries off entirely - without it, every
       visit to the categories page fired one no-gps request per year, around
       thirty of them, for a result nothing was going to read.
    */
    const gpsYearsToLoad = () => (filters().noGps ? yearsToLoad() : []);

    const allCategories = useCategoriesForYears(yearsToLoad);
    const categoryIdsWithoutGps = useCategoriesWithoutGpsForYears(gpsYearsToLoad);

    /*
       One library-wide call rather than one per year: restrictions are rare,
       so the whole list is small. Only asked while that filter is on.
    */
    const restricted = useRestrictedMedia(() => !!filters().restricted);
    // the marks ask for these too, but they do not say when the answer is in
    const managed = useManagedCategories(() => !!filters().mine || !!filters().drafts);
    const submissions = useSubmissions(() => !!filters().pending);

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
    const categoryIdsWithoutGpsByYear = createMemo(() =>
        filters().noGps
            ? new Map(
                  categoryIdsWithoutGps.map(result => {
                      const { data } = suspending(result);

                      return [data.year, new Set(data.categoryIds)] as const;
                  })
              )
            : undefined
    );

    const keeps = createMemo(() => {
        const { restricted: isRestricted, mine, drafts, pending } = filters();
        const managedData = mine || drafts ? suspending(managed).data : [];

        return {
            restricted: new Set(
                isRestricted ? suspending(restricted).data.map(r => r.categoryId) : []
            ),
            mine: new Set(managedData.filter(c => isMine(c, auth.accountStatus)).map(c => c.id)),
            drafts: new Set(managedData.filter(isUnfinished).map(c => c.id)),
            pending: new Set(
                pending ? countPending(suspending(submissions).data, auth.accountStatus).keys() : []
            )
        };
    });

    /*
       One memo per year, each reading only its own year's categories. Every
       category read through a query is a source of its own, so one memo over
       the whole library followed some 4,500 of them, and favoriting a single
       category filtered every year again. By position, not by result: the
       results are handed back anew as their queries update, and a year's memo
       should outlive that.
    */
    const filteredYears = mapArray(
        () => allCategories,
        result =>
            createMemo(() => {
                const { data } = suspending(result());

                return {
                    year: data.year,
                    categories: filterCategories(data.categories, filters(), {
                        ...keeps(),
                        noGps: categoryIdsWithoutGpsByYear()?.get(data.year)
                    })
                };
            }),
        { keyed: false }
    );

    const categoriesToDisplay = createMemo(() => {
        if (year() === "all") {
            void suspending(years).data;
        }

        const isFiltering = countCategoryFilters(filters()) > 0;

        const byYear = filteredYears().reduce<Record<number, ListedCategory[]>>((acc, filtered) => {
            const { year: listed, categories } = filtered();

            if (categories.length > 0 || !isFiltering) {
                acc[listed] = categories;
            }

            return acc;
        }, {});

        // those with nothing in them first, as somebody is about to do something about it
        const listed = year();
        const empty = filterCategories(marks.empty(), filters(), keeps()).filter(
            category => listed === "all" || category.year === listed
        );

        for (const category of empty.toReversed()) {
            byYear[category.year] = [category, ...(byYear[category.year] ?? [])];
        }

        return byYear;
    });

    // filtered down to nothing, rather than a library with nothing in it
    const noMatches = () =>
        Object.keys(categoriesToDisplay()).length === 0 && countCategoryFilters(filters()) > 0;

    /*
       What the listing is an answer to. Another year, or a filter that needs data
       of its own, is another answer - its skeleton rather than the last one's
       categories. The other filters only narrow what is already here.
    */
    const answers = () => [
        year(),
        !!filters().noGps,
        !!filters().restricted,
        !!filters().mine,
        !!filters().drafts,
        !!filters().pending
    ];

    return { categoriesToDisplay, noMatches, answers, setIsFavoriteMutation };
};
