import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { For, createRoot, createSignal } from "solid-js";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { afterEach, describe, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../_contexts/FullscreenContext";
import { useQueries, useQuery } from "../_contexts/api/_queryHooks";
import { Category } from "../_models/Category";
import { CategoryFilters } from "./_search";
import GridView from "./Grid";
import { CategoriesContext } from "../_contexts/api/CategoriesContext";
import { MediaContext } from "../_contexts/api/MediaContext";

// the toolbars, the filter bar and each year's tiles are theirs to test; which years are listed is this screen's
vi.mock("./components/Toolbar", () => ({ default: () => <nav /> }));
vi.mock("./components/ToolbarGrid", () => ({ default: () => null }));
vi.mock("./components/CategoryFilterBar", () => ({ default: () => null }));
vi.mock("./components/NoCategoriesMatch", () => ({ default: () => <p>no matches</p> }));
vi.mock("../_components/loading/SkeletonGrid", () => ({
    default: () => <div data-testid="skeleton" />
}));
vi.mock("./components/YearGrid", () => ({
    default: (props: { year: number; categories: Category[] }) => (
        <section data-testid="year">
            {props.year}: <For each={props.categories}>{c => <span>{c.name}</span>}</For>
        </section>
    )
}));

// the year and the filters, as the address names them - a test moves them
const [year, setYear] = createRoot(() => createSignal<number | "all">("all"));
const [filters, setFilters] = createRoot(() => createSignal<CategoryFilters>({}));

vi.mock("./hooks/useCategoryYear", () => ({ useCategoryYear: () => year }));
vi.mock("./hooks/useCategoryFilters", () => ({ useCleanCategoriesSearch: () => filters }));

// what the api answers, each test its own way - through the hooks the contexts use
let fetchYears: () => Promise<number[]>;
let fetchYear: (year: number) => Promise<Category[]>;
let fetchWithoutGps: (year: number) => Promise<string[]>;

const categoriesService = {
    yearsQuery: () =>
        useQuery(() => ({ queryKey: ["years"], queryFn: () => fetchYears(), retry: false })),
    categoriesForAllYearsQuery: (years: () => number[]) =>
        useQueries(() => ({
            queries: years().map(y => ({
                queryKey: ["year", y],
                queryFn: async () => ({ year: y, categories: await fetchYear(y) }),
                retry: false
            }))
        })),
    categoriesWithoutGpsForAllYearsQuery: (years: () => number[]) =>
        useQueries(() => ({
            queries: years().map(y => ({
                queryKey: ["noGps", y],
                queryFn: async () => ({ year: y, categoryIds: await fetchWithoutGps(y) }),
                retry: false
            }))
        })),
    setIsFavoriteMutation: { mutate: vi.fn() }
} as never;
const mediaService = {
    restrictedMediaQuery: (enabled: () => boolean) =>
        useQuery(() => ({
            queryKey: ["restricted"],
            queryFn: () => Promise.resolve([]),
            enabled: enabled()
        }))
} as never;

afterEach(() => {
    cleanup();
    setYear("all");
    setFilters({});
});

const category = (name: string) => ({ id: name, name, isFavorite: false }) as unknown as Category;

const mount = () => {
    const queryClient = new QueryClient();

    render(() => (
        <QueryClientProvider client={queryClient}>
            <CategoriesContext value={categoriesService}>
                <MediaContext value={mediaService}>
                    <FullscreenProvider>
                        <GridView />
                    </FullscreenProvider>
                </MediaContext>
            </CategoriesContext>
        </QueryClientProvider>
    ));
};

const years = () => screen.queryAllByTestId("year").map(section => section.textContent);
const skeleton = () => screen.queryByTestId("skeleton");

describe("the categories grid", () => {
    test("waits for the years and every year's categories, then lists them newest first", async () => {
        let answerYears!: (years: number[]) => void;
        const answers = new Map<number, (categories: Category[]) => void>();
        fetchYears = () => new Promise(resolve => (answerYears = resolve));
        fetchYear = y => new Promise(resolve => answers.set(y, resolve));

        mount();

        expect(skeleton()).toBeInTheDocument();

        answerYears([2023, 2024]);

        await vi.waitFor(() => expect(answers.size).toBe(2));

        answers.get(2024)!([category("Beach")]);
        await Promise.resolve();

        // one year in is not the listing
        expect(skeleton()).toBeInTheDocument();
        expect(years()).toEqual([]);

        answers.get(2023)!([category("Snow")]);

        expect(await screen.findByText("Snow")).toBeInTheDocument();
        expect(years()).toEqual(["2024: Beach", "2023: Snow"]);
        expect(skeleton()).not.toBeInTheDocument();
    });

    test("another year shows its own skeleton, not the last one's categories", async () => {
        const answers = new Map<number, (categories: Category[]) => void>();
        fetchYear = y => new Promise(resolve => answers.set(y, resolve));
        setYear(2024);

        mount();

        answers.get(2024)!([category("Beach")]);

        expect(await screen.findByText("Beach")).toBeInTheDocument();

        setYear(2023);

        await vi.waitFor(() => expect(answers.has(2023)).toBe(true));

        expect(skeleton()).toBeInTheDocument();
        expect(years()).toEqual([]);

        answers.get(2023)!([category("Snow")]);

        expect(await screen.findByText("Snow")).toBeInTheDocument();
        expect(years()).toEqual(["2023: Snow"]);
    });

    test("a filter that needs data of its own waits for it, and narrows to it", async () => {
        let answerWithoutGps!: (ids: string[]) => void;
        fetchYear = () => Promise.resolve([category("Beach"), category("Snow")]);
        fetchWithoutGps = () => new Promise(resolve => (answerWithoutGps = resolve));
        setYear(2024);

        mount();

        expect(await screen.findByText("Snow")).toBeInTheDocument();

        setFilters({ noGps: true });

        await vi.waitFor(() => expect(answerWithoutGps).toBeDefined());

        expect(skeleton()).toBeInTheDocument();

        answerWithoutGps(["Snow"]);

        await vi.waitFor(() => expect(years()).toEqual(["2024: Snow"]));
    });

    test("says when the filters leave nothing", async () => {
        fetchYear = () => Promise.resolve([category("Beach")]);
        setYear(2024);
        setFilters({ f: true });

        mount();

        expect(await screen.findByText("no matches")).toBeInTheDocument();
    });

    test("says it could not load them, and tries the one that failed again when asked", async () => {
        let attempts = 0;
        fetchYear = () => {
            attempts++;

            return attempts === 1
                ? Promise.reject(new Error("down"))
                : Promise.resolve([category("Beach")]);
        };
        setYear(2024);

        mount();

        expect(await screen.findByText("Could not load categories")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText("Beach")).toBeInTheDocument();
    });
});
