import { cleanup, render, screen } from "@solidjs/testing-library";
import { createRoot, createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { useCategoryYear } from "./useCategoryYear";
import { AreaSettingsContext } from "../../_contexts/settings/AreaSettingsContext";

// the address, stood in for: the real tree's matches are not resolved under test
const [search, setSearch] = createRoot(() => createSignal<{ year?: number | "all" }>({}));

vi.mock("@tanstack/solid-router", () => ({
    getRouteApi: () => ({ useSearch: () => search })
}));

const areaSettings = [{ categoryYearFilter: 2015 }, {}] as never;

afterEach(cleanup);

const Probe = () => {
    const year = useCategoryYear();

    return <span data-testid="year">{String(year())}</span>;
};

describe("the year being listed", () => {
    test("is the kept one where the address has none, and the address's once it does", () => {
        setSearch({});
        flush();
        render(() => (
            <AreaSettingsContext value={areaSettings}>
                <Probe />
            </AreaSettingsContext>
        ));

        expect(screen.getByTestId("year")).toHaveTextContent("2015");

        // stepping Back to another year: the listing follows the address at once
        setSearch({ year: 2019 });
        flush();

        expect(screen.getByTestId("year")).toHaveTextContent("2019");
    });

    // the router hands back what the validator dropped, so it is checked again here
    test("is the kept one where the address has something that is not a year", () => {
        setSearch({ year: "soon" as never });
        flush();
        render(() => (
            <AreaSettingsContext value={areaSettings}>
                <Probe />
            </AreaSettingsContext>
        ));

        expect(screen.getByTestId("year")).toHaveTextContent("2015");
    });
});
