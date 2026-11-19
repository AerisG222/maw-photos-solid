import { cleanup, render, screen } from "@solidjs/testing-library";
import { createRoot, createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

// the address, stood in for: the real tree's matches are not resolved under test
const [search, setSearch] = createRoot(() => createSignal<{ year?: number | "all" }>({}));

vi.mock("@tanstack/solid-router", () => ({
    getRouteApi: () => ({ useSearch: () => search })
}));

vi.mock("../../_contexts/settings/AreaSettingsContext", () => ({
    useAreaSettingsContext: () => [{ categoryYearFilter: 2015 }, {}]
}));

import { useCategoryYear } from "./useCategoryYear";

afterEach(cleanup);

const Probe = () => {
    const year = useCategoryYear();

    return <span data-testid="year">{String(year())}</span>;
};

describe("the year being listed", () => {
    test("is the kept one where the address has none, and the address's once it does", () => {
        setSearch({});
        flush();
        render(() => <Probe />);

        expect(screen.getByTestId("year")).toHaveTextContent("2015");

        // stepping Back to another year: the listing follows the address at once
        setSearch({ year: 2019 });
        flush();

        expect(screen.getByTestId("year")).toHaveTextContent("2019");
    });
});
