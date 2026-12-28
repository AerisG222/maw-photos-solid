import { useContext } from "solid-js";
import { linkOptions } from "@tanstack/solid-router";

import { AreaSettingsContext } from "../../_contexts/settings/AreaSettingsContext";
import { equalsIgnoreCase } from "../../_models/utils/StringUtils";
import { categoriesGridRoute, categoriesListRoute } from "../_routeTree";
import { CategoryFilters } from "../_search";

/*
   To the listing in the view used last, narrowed to `filters` in every year. Straight to the
   view, as the index would add the filters last used.
*/
export const useListingLink = () => {
    const [area] = useContext(AreaSettingsContext);

    return (filters: CategoryFilters) =>
        linkOptions({
            to: equalsIgnoreCase("list", area.categoriesView)
                ? categoriesListRoute.to
                : categoriesGridRoute.to,
            search: { ...filters, year: "all" }
        });
};
