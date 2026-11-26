import { createMemo, useContext } from "solid-js";
import { getRouteApi } from "@tanstack/solid-router";

import { AreaSettingsContext } from "../../_contexts/settings/AreaSettingsContext";
import { useGoTo } from "../../_media/services/_navigation";
import { CategoryFilters, categoryFiltersOf, validateCategoriesSearch } from "../_search";
import { countCategoryFilters } from "../_filters";

const route = getRouteApi("/categories");

/*
   Validated again here because the router's answer is not the validator's: it
   lays the result over the raw query string, so a value the validator dropped
   comes straight back.
*/
export const useCleanCategoriesSearch = () => {
    const search = route.useSearch();

    return createMemo(() =>
        validateCategoriesSearch(search() as Parameters<typeof validateCategoriesSearch>[0])
    );
};

/*
   The listing's filters, read from and written to the address, and remembered for
   the next visit. Replacing rather than pushing, so Back leaves the listing
   instead of undoing each click.
*/
export const useCategoryFilters = () => {
    const search = useCleanCategoriesSearch();
    const goTo = useGoTo();
    const [, { updateArea }] = useContext(AreaSettingsContext);

    const update = (changes: CategoryFilters) => {
        const next = { ...search(), ...changes };

        updateArea({ categoriesFilters: categoryFiltersOf(next) });
        goTo({ to: ".", search: next }, { replace: true });
    };

    const clear = () => {
        updateArea({ categoriesFilters: {} });
        goTo({ to: ".", search: { year: search().year } }, { replace: true });
    };

    return {
        filters: search,
        activeCount: () => countCategoryFilters(search()),
        update,
        clear
    };
};
