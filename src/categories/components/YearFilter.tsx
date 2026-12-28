import { Component, createEffect, useContext } from "solid-js";
import { getRouteApi, useNavigate } from "@tanstack/solid-router";

import { AreaSettingsContext } from "../../_contexts/settings/AreaSettingsContext";
import { CategoryMarksContext } from "../../_contexts/CategoryMarksContext";
import { useYears } from "../../_contexts/api/categories";
import { suspending } from "../../_contexts/api/_queryHooks";

import { addressedYear } from "../_search";
import { useCategoryYear } from "../hooks/useCategoryYear";

import Select from "../../_components/input/Select";
import QueryBoundary from "../../_components/state/QueryBoundary";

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
    const [area, { updateArea }] = useContext(AreaSettingsContext);
    const marks = useContext(CategoryMarksContext);
    const search = route.useSearch();
    const navigate = useNavigate();
    const year = useCategoryYear();

    createEffect(
        () => [addressedYear(search()), area.categoryYearFilter] as const,
        ([year, kept]) => {
            if (year !== undefined && year !== kept) {
                updateArea({ categoryYearFilter: year });
            }
        }
    );

    const onChangeFilter = (val: string) => {
        const parsed = parseInt(val, 10);
        const year = val === "all" || isNaN(parsed) ? "all" : parsed;

        updateArea({ categoryYearFilter: year });
        void navigate({ to: ".", search: { ...search(), year }, replace: true });
    };

    // with those that only have a category with nothing in it yet
    const toKvp = (allYears: number[]) => [
        { id: "all", name: "All" },
        ...[...new Set([...allYears, ...marks.empty().map(c => c.year)])]
            .sort((a, b) => b - a)
            .map(y => ({ id: y, name: y.toString() }))
    ];

    // read under the boundary below: nothing is drawn until the years land
    const years = suspending(useYears());

    return (
        <QueryBoundary errorTitle="Could not load the years">
            <Select
                inline
                title="Year"
                itemArray={toKvp(years.data)}
                selectedValue={year()}
                onChange={onChangeFilter}
            />
        </QueryBoundary>
    );
};

export default YearFilter;
