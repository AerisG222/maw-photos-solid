import { useContext } from "solid-js";
import { getRouteApi } from "@tanstack/solid-router";

import { AreaSettingsContext } from "../../_contexts/settings/AreaSettingsContext";
import { addressedYear } from "../_search";

const route = getRouteApi("/categories");

/*
   The year being listed: the one in the address, or the one kept from last
   time where the address has none - a link straight to the grid, say.

   Read from the address itself rather than from the setting it is copied
   into (see YearFilter). Stepping Back to another year changed the setting a
   frame after the address, so the listing answered the old year first and
   then the new one.
*/
export const useCategoryYear = () => {
    const [area] = useContext(AreaSettingsContext);
    const search = route.useSearch();

    return () => addressedYear(search()) ?? area.categoryYearFilter;
};
