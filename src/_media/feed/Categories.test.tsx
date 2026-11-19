import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { For, createRoot, createSignal } from "solid-js";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { afterEach, describe, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../../_contexts/FullscreenContext";
import { useInfiniteQuery } from "../../_contexts/api/_queryHooks";
import { Category } from "../../_models/Category";
import { SearchResults } from "../../_models/SearchResults";
import { Uuid } from "../../_models/Uuid";

// the cards, the chain, the toolbar and the filter menu are theirs to test; what is listed is this screen's
vi.mock("../../_components/categories/CategoryCard", () => ({
    default: (props: { category: Category }) => (
        <div data-testid="category">{props.category.name}</div>
    )
}));
vi.mock("../../_components/categories/useCategoryRowHeight", () => ({
    useCategoryRowHeight: () => () => 100
}));
vi.mock("../../_components/listing/ListingSurface", () => ({
    default: (props: {
        items: Category[];
        children: (item: Category, index: number) => unknown;
    }) => <For each={props.items}>{item => props.children(item, 0) as never}</For>
}));
vi.mock("../../_components/listing/LoadMore", () => ({ default: () => null }));
vi.mock("../../_components/loading/SkeletonGrid", () => ({
    default: () => <div data-testid="skeleton" />
}));
vi.mock("../../places/components/PlaceChain", () => ({ default: () => null }));
vi.mock("../../places/usePlaceChain", () => ({ usePlaceChain: () => () => [] }));
vi.mock("./ToolbarCategories", () => ({ default: () => <nav /> }));
vi.mock("./FeedFilterMenu", () => ({ default: () => null }));
vi.mock("./EmptyClanMessage", () => ({ default: () => <p>empty clan</p> }));
vi.mock("./useFeedPreferences", () => ({
    feedLabelArea: () => "people",
    useFeedPreferences: () => ({ rememberFilters: () => undefined })
}));
vi.mock("../services/_navigation", () => ({ useGoTo: () => () => undefined }));
vi.mock("../../_contexts/api/CategoriesContext", () => ({
    useCategoriesContext: () => ({ setIsFavoriteMutation: { mutate: vi.fn() } })
}));

// the person the feed is about, as the address names them - a test moves it
const [personId, setPersonId] = createRoot(() => createSignal("ann"));

vi.mock("./_subject", () => ({
    useFeedSubject: () => ({
        personId,
        clanId: () => undefined,
        placeId: () => undefined,
        isClan: () => false,
        isPlace: () => false,
        subject: () => ({ kind: "person", id: personId() }),
        subjectKindName: () => "person",
        subjectName: () => personId(),
        categoryScope: () => "they appear in",
        favoritesOnly: () => false,
        mediaType: () => undefined,
        subjectIsEmpty: () => false
    })
}));

// each person's categories, from a fetch each test answers its own way
let fetchCategories: (personId: string) => Promise<SearchResults<Category>>;

// the feed's query, keyed and switched on as the real ones are
const pagedCategories = (id: () => Uuid | undefined) =>
    useInfiniteQuery(() => ({
        queryKey: ["categories", id()],
        queryFn: ({ queryKey }) => fetchCategories(queryKey[1]!),
        enabled: id() !== undefined,
        initialPageParam: 0,
        getNextPageParam: () => undefined,
        retry: false
    }));

vi.mock("../../_contexts/api/PeopleContext", () => ({
    usePeopleContext: () => ({ personCategoriesQuery: pagedCategories })
}));
vi.mock("../../_contexts/api/ClansContext", () => ({
    useClansContext: () => ({ clanCategoriesQuery: pagedCategories })
}));
vi.mock("../../_contexts/api/PlacesContext", () => ({
    usePlacesContext: () => ({ placeCategoriesQuery: pagedCategories })
}));

import Categories from "./Categories";

afterEach(() => {
    cleanup();
    setPersonId("ann");
});

const page = (names: string[]): SearchResults<Category> => ({
    results: names.map(name => ({ id: name, name }) as unknown as Category),
    hasMoreResults: false,
    nextOffset: 0
});

const mount = () => {
    const queryClient = new QueryClient();

    render(() => (
        <QueryClientProvider client={queryClient}>
            <FullscreenProvider>
                <Categories />
            </FullscreenProvider>
        </QueryClientProvider>
    ));
};

const listed = () => screen.queryAllByTestId("category").map(card => card.textContent);
const skeleton = () => screen.queryByTestId("skeleton");

describe("a feed's categories", () => {
    test("waits for the first page, then lists it", async () => {
        let answer!: (results: SearchResults<Category>) => void;
        fetchCategories = () => new Promise(resolve => (answer = resolve));

        mount();

        expect(skeleton()).toBeInTheDocument();

        answer(page(["Beach", "Snow"]));

        expect(await screen.findByText("Snow")).toBeInTheDocument();
        expect(listed()).toEqual(["Beach", "Snow"]);
        expect(skeleton()).not.toBeInTheDocument();
    });

    test("another person shows their own skeleton, not the last one's categories", async () => {
        const answers = new Map<string, (results: SearchResults<Category>) => void>();
        fetchCategories = id => new Promise(resolve => answers.set(id, resolve));

        mount();

        answers.get("ann")!(page(["Beach"]));

        expect(await screen.findByText("Beach")).toBeInTheDocument();

        setPersonId("bob");

        await vi.waitFor(() => expect(answers.has("bob")).toBe(true));

        expect(skeleton()).toBeInTheDocument();
        expect(listed()).toEqual([]);

        answers.get("bob")!(page(["Snow"]));

        expect(await screen.findByText("Snow")).toBeInTheDocument();
        expect(listed()).toEqual(["Snow"]);
    });

    test("says so when there is nothing to show", async () => {
        fetchCategories = () => Promise.resolve(page([]));

        mount();

        expect(await screen.findByText("There is nothing to show here")).toBeInTheDocument();
    });

    test("says it could not load them, and tries again when asked", async () => {
        let attempts = 0;
        fetchCategories = () => {
            attempts++;

            return attempts === 1
                ? Promise.reject(new Error("down"))
                : Promise.resolve(page(["Ok"]));
        };

        mount();

        expect(
            await screen.findByText("Could not load categories for this person")
        ).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText("Ok")).toBeInTheDocument();
    });
});
