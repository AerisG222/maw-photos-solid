import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { For, createRoot, createSignal } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { AuthContext } from "../_contexts/AuthContext";
import { CategoryMarksProvider } from "../_contexts/CategoryMarksContext";
import { FullscreenProvider } from "../_contexts/FullscreenContext";
import { Category } from "../_models/Category";
import { Uuid } from "../_models/Uuid";
import { CategoryFilters } from "./_search";
import GridView from "./Grid";
import { ApiProvider, answering, failure } from "../_testing/api";
import { signedIn } from "../_testing/auth";
import { id } from "../_testing/access";
import { managed, submission } from "../_testing/sharing";

// the toolbars, the filter bar and each year's tiles are theirs to test; which years are listed is this screen's
vi.mock("./components/Toolbar", () => ({ default: () => <nav /> }));
vi.mock("./components/ToolbarGrid", () => ({ default: () => null }));
vi.mock("./components/CategoryFilterBar", () => ({ default: () => null }));
vi.mock("./components/ApprovalNotice", () => ({ default: () => null }));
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

// what the api answers, each test its own way
let fetchYears: () => unknown;
let fetchYear: (year: number) => unknown;
let fetchWithoutGps: (year: number) => unknown;
let fetchManaged: () => unknown = () => [];
let fetchSubmissions: () => unknown = () => [];

const answerCategories = (path: string) => {
    if (path === "categories/years") {
        return fetchYears();
    }

    if (path === "media/restricted") {
        return [];
    }

    if (path === "categories/managed") {
        return fetchManaged();
    }

    if (path === "submissions") {
        return fetchSubmissions();
    }

    const [, year, noGps] = /^categories\/years\/(\d+)(\/no-gps)?$/.exec(path) ?? [];

    if (!year) {
        return failure(404);
    }

    return noGps ? fetchWithoutGps(Number(year)) : fetchYear(Number(year));
};

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    setYear("all");
    setFilters({});
    fetchManaged = () => [];
    fetchSubmissions = () => [];
});

const anna = signedIn({ accountStatus: { id: id("anna"), status: "active" } });

const category = (name: string) =>
    ({
        id: name,
        name,
        isFavorite: false,
        effectiveDate: "2020-01-01",
        modified: "2020-01-01"
    }) as unknown as Category;

const mount = (auth = signedIn()) => {
    answering(answerCategories);

    render(() => (
        <ApiProvider>
            <AuthContext value={auth}>
                <CategoryMarksProvider>
                    <FullscreenProvider>
                        <GridView />
                    </FullscreenProvider>
                </CategoryMarksProvider>
            </AuthContext>
        </ApiProvider>
    ));
};

const years = () => screen.queryAllByTestId("year").map(section => section.textContent);
const skeleton = () => screen.queryByTestId("skeleton");

describe("the categories grid", () => {
    test("waits for the years and every year's categories, then lists them newest first", async () => {
        let answerYears: ((years: number[]) => void) | undefined;
        const answers = new Map<number, (categories: Category[]) => void>();
        fetchYears = () => new Promise(resolve => (answerYears = resolve));
        fetchYear = y => new Promise(resolve => answers.set(y, resolve));

        mount();

        await vi.waitFor(() => expect(answerYears).toBeDefined());
        expect(skeleton()).toBeInTheDocument();

        answerYears!([2023, 2024]);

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

        await vi.waitFor(() => expect(answers.has(2024)).toBe(true));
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
        let answerWithoutGps: ((ids: string[]) => void) | undefined;
        fetchYear = () => [category("Beach"), category("Snow")];
        fetchWithoutGps = () => new Promise(resolve => (answerWithoutGps = resolve));
        setYear(2024);

        mount();

        expect(await screen.findByText("Snow")).toBeInTheDocument();

        setFilters({ noGps: true });

        await vi.waitFor(() => expect(answerWithoutGps).toBeDefined());

        expect(skeleton()).toBeInTheDocument();

        answerWithoutGps!(["Snow"]);

        await vi.waitFor(() => expect(years()).toEqual(["2024: Snow"]));
    });

    test("narrows to the reader's own", async () => {
        fetchYear = () => [category("Beach"), category("Snow")];
        fetchManaged = () => [
            { id: "Snow", ownerId: "anna" },
            { id: "Beach", ownerId: "max" }
        ];
        setYear(2024);
        setFilters({ mine: true });

        mount(signedIn({ accountStatus: { id: "anna", status: "active" } }));

        await vi.waitFor(() => expect(years()).toEqual(["2024: Snow"]));
    });

    test("has those with nothing in them, first and in a year of their own", async () => {
        const empty = { mediaCount: 0 };

        fetchYears = () => [2024];
        fetchYear = () => [category("Beach")];
        fetchManaged = () => [
            managed({ ...empty, id: id("a"), name: "Hike", year: 2027 }),
            managed({ ...empty, id: id("b"), name: "Snow", year: 2024 }),
            // in its year's own listing already
            managed({ id: id("c"), name: "Lake", year: 2024 })
        ];

        mount(anna);

        await vi.waitFor(() => expect(years()).toEqual(["2027: Hike", "2024: SnowBeach"]));

        setYear(2024);
        await vi.waitFor(() => expect(years()).toEqual(["2024: SnowBeach"]));
    });

    test("narrows to what is unfinished", async () => {
        fetchYear = () => [category("Beach"), category("Snow")];
        fetchManaged = () => [
            managed({ id: "Snow" as Uuid }),
            managed({ id: "Beach" as Uuid, isDraft: false }),
            managed({ name: "Hike", year: 2024, isDraft: false, mediaCount: 0 })
        ];
        setYear(2024);
        setFilters({ drafts: true });

        mount(anna);

        await vi.waitFor(() => expect(years()).toEqual(["2024: HikeSnow"]));
    });

    test("narrows to where photos are waiting", async () => {
        fetchYear = () => [category("Beach"), { ...category("Hike"), id: id("hike") }];
        fetchSubmissions = () => [submission("1")];
        setYear(2024);
        setFilters({ pending: true });

        mount(anna);

        await vi.waitFor(() => expect(years()).toEqual(["2024: Hike"]));
    });

    test("says when the filters leave nothing", async () => {
        fetchYear = () => [category("Beach")];
        setYear(2024);
        setFilters({ f: true });

        mount();

        expect(await screen.findByText("no matches")).toBeInTheDocument();
    });

    test("says it could not load them, and tries the one that failed again when asked", async () => {
        let attempts = 0;
        fetchYear = () => (++attempts === 1 ? failure() : [category("Beach")]);
        setYear(2024);

        mount();

        expect(await screen.findByText("Could not load categories")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText("Beach")).toBeInTheDocument();
    });
});
