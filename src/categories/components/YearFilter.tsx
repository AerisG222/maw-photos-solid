import { Component, Show, createEffect, useContext } from "solid-js";
import { getRouteApi, useNavigate } from "@tanstack/solid-router";

import { AreaSettingsContext } from "../../_contexts/settings/AreaSettingsContext";
import { CategoriesContext } from "../../_contexts/api/CategoriesContext";

import { useCategoryYear } from "../hooks/useCategoryYear";

import Select from "../../_components/input/Select";

const route = getRouteApi("/categories");

/*
   The year being listed lives in two places: the address, so a link or a reload
   shows the same thing, and a setting, so coming back without one picks up
   where you were. The address wins - arriving with a year, or stepping back to
   one, becomes the setting too: kept below, as the one thing here that is a
   side effect - writing what is saved. Everything that lists reads the
   address first (useCategoryYear), so it never waits on that copy.
*/
const YearFilter: Component = () => {
    const { yearsQuery } = useContext(CategoriesContext);
    const [area, { setCategoryYearFilter }] = useContext(AreaSettingsContext);
    const search = route.useSearch();
    const navigate = useNavigate();
    const year = useCategoryYear();

    createEffect(
        () => [search().year, area.categoryYearFilter] as const,
        ([year, kept]) => {
            if (year !== undefined && year !== kept) {
                setCategoryYearFilter(year);
            }
        }
    );

    const onChangeFilter = (val: string) => {
        const parsed = parseInt(val, 10);
        const year = val === "all" || isNaN(parsed) ? "all" : parsed;

        setCategoryYearFilter(year);
        void navigate({ to: ".", search: { ...search(), year }, replace: true });
    };

    const toKvp = (allYears: number[]) =>
        !allYears
            ? []
            : [
                  { id: "all", name: "All" },
                  ...allYears.map(y => {
                      return {
                          id: y,
                          name: y.toString()
                      };
                  })
              ];

    const years = yearsQuery();

    return (
        <Show when={years.isSuccess}>
            <Select
                inline
                title="Year"
                itemArray={toKvp(years.data)}
                selectedValue={year()}
                onChange={onChangeFilter}
            />
        </Show>
    );
};

export default YearFilter;
