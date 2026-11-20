import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { For, Show, createRoot, createSignal } from "solid-js";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { afterEach, describe, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../_contexts/FullscreenContext";
import { useInfiniteQuery } from "../_contexts/api/_queryHooks";
import { Category } from "../_models/Category";
import { SearchResults } from "../_models/SearchResults";
import SearchPage from "./SearchPage";
import { SearchContext } from "./contexts/SearchContext";

// the bar, the toolbar and the filters are theirs to test; what the search answers is this page's
vi.mock("./components/Toolbar", () => ({ default: () => <nav /> }));
vi.mock("./components/SearchBar", () => ({ default: () => null }));
vi.mock("./components/SearchFilterMenu", () => ({ default: () => null }));
vi.mock("../_components/listing/LoadMore", () => ({
    default: (props: { hasMore: boolean; onLoad: () => void }) => (
        <Show when={props.hasMore}>
            <button onClick={() => props.onLoad()}>more</button>
        </Show>
    )
}));
vi.mock("./useSearchFilters", () => ({
    useSearchFilters: () => ({ filters: () => ({}), activeCount: () => 0, clear: () => undefined })
}));

// the term that has been searched for - a test moves it to search again
const [activeTerm, setActiveTerm] = createRoot(() => createSignal(""));

// each page of each term, from a fetch each test answers its own way
let fetchPage: (term: string, offset: number) => Promise<SearchResults<Category>>;

const search = [
    {
        get activeTerm() {
            return activeTerm();
        }
    },
    {
        categorySearchQuery: (term: () => string) =>
            useInfiniteQuery(() => ({
                queryKey: ["search", term()],
                // as the real one: no term is no request, and no results
                queryFn: ({ queryKey, pageParam }) =>
                    queryKey[1] ? fetchPage(queryKey[1], pageParam) : undefined,
                initialPageParam: 0,
                getNextPageParam: (last: SearchResults<Category> | undefined) =>
                    last?.hasMoreResults ? last.nextOffset : undefined,
                retry: false
            })),
        setIsFavoriteMutation: { mutate: vi.fn() }
    }
] as never;

afterEach(() => {
    cleanup();
    setActiveTerm("");
});

const category = (name: string) => ({ id: name, name }) as unknown as Category;

const page = (names: string[], nextOffset?: number): SearchResults<Category> => ({
    results: names.map(category),
    hasMoreResults: nextOffset !== undefined,
    nextOffset: nextOffset ?? 0
});

const mount = () => {
    const queryClient = new QueryClient();

    render(() => (
        <QueryClientProvider client={queryClient}>
            <SearchContext value={search}>
                <FullscreenProvider>
                    <SearchPage
                        skeleton={<div data-testid="skeleton" />}
                        results={categories => (
                            <For each={categories()}>
                                {item => <div data-testid="category">{item.name}</div>}
                            </For>
                        )}
                    />
                </FullscreenProvider>
            </SearchContext>
        </QueryClientProvider>
    ));
};

const listed = () => screen.queryAllByTestId("category").map(card => card.textContent);
const skeleton = () => screen.queryByTestId("skeleton");

describe("the search page", () => {
    test("with nothing searched for yet, shows neither results nor a skeleton", () => {
        fetchPage = vi.fn();

        mount();

        expect(skeleton()).not.toBeInTheDocument();
        expect(listed()).toEqual([]);
        expect(fetchPage).not.toHaveBeenCalled();
    });

    test("waits for the first page, then adds the next to it without a skeleton", async () => {
        const answers = new Map<number, (results: SearchResults<Category>) => void>();
        fetchPage = (_term, offset) => new Promise(resolve => answers.set(offset, resolve));
        setActiveTerm("lake");

        mount();

        expect(skeleton()).toBeInTheDocument();

        answers.get(0)!(page(["Tahoe"], 1));

        expect(await screen.findByText("Tahoe")).toBeInTheDocument();
        expect(skeleton()).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "more" }));

        await vi.waitFor(() => expect(answers.has(1)).toBe(true));

        expect(skeleton()).not.toBeInTheDocument();
        expect(listed()).toEqual(["Tahoe"]);

        answers.get(1)!(page(["Placid"]));

        expect(await screen.findByText("Placid")).toBeInTheDocument();
        expect(listed()).toEqual(["Tahoe", "Placid"]);
    });

    test("another term shows its own skeleton, not the last term's results", async () => {
        const answers = new Map<string, (results: SearchResults<Category>) => void>();
        fetchPage = term => new Promise(resolve => answers.set(term, resolve));
        setActiveTerm("lake");

        mount();

        answers.get("lake")!(page(["Tahoe"]));

        expect(await screen.findByText("Tahoe")).toBeInTheDocument();

        setActiveTerm("beach");

        await vi.waitFor(() => expect(answers.has("beach")).toBe(true));

        expect(skeleton()).toBeInTheDocument();
        expect(listed()).toEqual([]);

        answers.get("beach")!(page(["Malibu"]));

        expect(await screen.findByText("Malibu")).toBeInTheDocument();
        expect(listed()).toEqual(["Malibu"]);
    });

    test("says so when nothing matches", async () => {
        fetchPage = () => Promise.resolve(page([]));
        setActiveTerm("nothing");

        mount();

        expect(await screen.findByText("No categories match that search")).toBeInTheDocument();
    });

    test("says the search failed, and tries again when asked", async () => {
        let attempts = 0;
        fetchPage = () => {
            attempts++;

            return attempts === 1
                ? Promise.reject(new Error("down"))
                : Promise.resolve(page(["Ok"]));
        };
        setActiveTerm("lake");

        mount();

        expect(await screen.findByText("Search could not be completed")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText("Ok")).toBeInTheDocument();
    });
});
