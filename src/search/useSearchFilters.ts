import { createMemo, useContext } from "solid-js";
import { getRouteApi } from "@tanstack/solid-router";

import { AreaSettingsContext } from "../_contexts/settings/AreaSettingsContext";
import { useGoTo } from "../_media/services/_navigation";
import { MediaFilters, countMediaFilters, validateMediaFilters } from "../_models/MediaFilters";

const route = getRouteApi("/search");

/*
   Search's filters, read from and written to the address, and remembered for the
   next visit. The term itself is kept
   in SearchContext, where it has always been, so results come back when returning
   from a category.
*/
export const useSearchFilters = () => {
    const search = route.useSearch();
    const goTo = useGoTo();
    const [, { updateArea }] = useContext(AreaSettingsContext);
    // validated again - see useCategoryMediaFilters
    const filters = createMemo(() =>
        validateMediaFilters(search() as unknown as Record<string, unknown>)
    );

    return {
        filters,
        activeCount: () => countMediaFilters(filters()),
        update: (changes: MediaFilters) => {
            const next = { ...filters(), ...changes };

            updateArea({ searchFilters: next });
            goTo({ to: ".", search: next }, { replace: true });
        },
        clear: () => {
            updateArea({ searchFilters: {} });
            goTo({ to: ".", search: {} }, { replace: true });
        }
    };
};
