import { For } from "solid-js";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/solid-query";
import { afterEach, describe, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../_contexts/FullscreenContext";
import { YearStat } from "../_models/YearStat";
import ViewCombined from "./Summary";
import { StatsContext } from "../_contexts/api/StatsContext";

// the chart, the toolbar and the header are theirs to test; the numbers are this screen's
vi.mock("./components/Treemap", () => ({
    default: (props: { data: { name: string; value: number }[] }) => (
        <ul data-testid="chart">
            <For each={props.data}>{point => <li>{`${point.name}: ${point.value}`}</li>}</For>
        </ul>
    )
}));
vi.mock("./components/Toolbar", () => ({ default: () => <nav /> }));
vi.mock("./components/Header", () => ({ default: () => null }));
vi.mock("@tanstack/solid-router", async importOriginal => ({
    ...(await importOriginal<typeof import("@tanstack/solid-router")>()),
    getRouteApi: () => ({
        useSearch: () => () => ({ type: "all", mode: "count" }),
        useNavigate: () => () => Promise.resolve()
    })
}));

// the statistics, from a fetch each test answers its own way
let fetchStats: () => Promise<YearStat[]>;

const statsService = {
    statsByYearQuery: () =>
        useQuery(() => ({ queryKey: ["stats"], queryFn: () => fetchStats(), retry: false }))
} as never;

afterEach(cleanup);

const year = (y: number, mediaCount: number) => ({
    year: y,
    categoryCount: 2,
    mediaTypeStats: [{ mediaType: "photo", mediaCount, fileSize: 10, duration: 0 }]
});

const mount = () => {
    const queryClient = new QueryClient();

    render(() => (
        <QueryClientProvider client={queryClient}>
            <StatsContext value={statsService}>
                <FullscreenProvider>
                    <ViewCombined />
                </FullscreenProvider>
            </StatsContext>
        </QueryClientProvider>
    ));
};

describe("the statistics summary", () => {
    test("waits on its skeleton, then shows a point for each year", async () => {
        let answer!: (stats: YearStat[]) => void;
        fetchStats = () => new Promise(resolve => (answer = resolve));

        mount();

        expect(screen.queryByTestId("chart")).toBeNull();

        answer([year(2020, 5), year(2021, 7)]);

        expect(await screen.findByText("2020: 5")).toBeInTheDocument();
        expect(screen.getByText("2021: 7")).toBeInTheDocument();
    });

    test("says it could not load them, and tries again when asked", async () => {
        let attempts = 0;
        fetchStats = () => {
            attempts++;

            return attempts === 1
                ? Promise.reject(new Error("down"))
                : Promise.resolve([year(2022, 3)]);
        };

        mount();

        expect(await screen.findByText("Could not load statistics")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText("2022: 3")).toBeInTheDocument();
    });
});
