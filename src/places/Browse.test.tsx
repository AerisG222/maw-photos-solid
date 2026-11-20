import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { For, createRoot, createSignal } from "solid-js";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { afterEach, describe, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../_contexts/FullscreenContext";
import { useQuery } from "../_contexts/api/_queryHooks";
import { PlaceFilter } from "../_contexts/api/PlacesContext";
import { Place } from "../_models/Place";
import { Uuid } from "../_models/Uuid";
import { AuthContext } from "../_contexts/AuthContext";
import { PlacesContext } from "../_contexts/api/PlacesContext";
import { ListingSettingsContext } from "../_contexts/settings/ListingSettingsContext";
import { signedIn } from "../_testing/auth";
import Browse from "./Browse";

// the cards, the chain, the dialogs and the toolbar are theirs to test; what is listed is this screen's
vi.mock("./components/PlaceCard", () => ({
    default: (props: { place: Place }) => <div data-testid="place">{props.place.name}</div>
}));
vi.mock("./components/PlaceChain", () => ({ default: () => null }));
vi.mock("./components/PlaceCoverDialog", () => ({ default: () => null }));
vi.mock("./components/PlaceMergeDialog", () => ({ default: () => null }));
vi.mock("./components/PlaceMoveDialog", () => ({ default: () => null }));
vi.mock("./components/PlaceSearchBar", () => ({ default: () => null }));
vi.mock("./components/Toolbar", () => ({ default: () => <nav /> }));
vi.mock("../_components/loading/SkeletonGrid", () => ({
    default: () => <div data-testid="skeleton" />
}));
vi.mock("../_components/listing/ListingSurface", () => ({
    default: (props: { items: Place[]; children: (item: Place, index: number) => unknown }) => (
        <For each={props.items}>{item => props.children(item, 0) as never}</For>
    )
}));

// the level of the tree, as the address names it - a test moves it to drill in
const [placeIdParam, setPlaceIdParam] = createRoot(() => createSignal<string | undefined>());

vi.mock("@tanstack/solid-router", async importOriginal => ({
    ...(await importOriginal<typeof import("@tanstack/solid-router")>()),
    getRouteApi: () => ({
        useParams: () => () => ({ placeId: placeIdParam() }),
        useSearch: () => () => ({}),
        useNavigate: () => () => Promise.resolve()
    })
}));
vi.mock("../_media/services/_navigation", () => ({ useGoTo: () => () => undefined }));
vi.mock("./usePlaceChain", () => ({ usePlaceChain: () => () => [] }));

// the places, from a fetch each test answers its own way - through the hooks the contexts use
let fetchPlaces: (filter: PlaceFilter) => Promise<Place[]>;

const PARENT = "3f2504e0-4f89-41d3-9a0c-0305e82c3301" as Uuid;

const placesService = {
    placesQuery: (filter: () => PlaceFilter) =>
        useQuery(() => ({
            queryKey: ["places", filter()],
            queryFn: ({ queryKey }) => fetchPlaces(queryKey[1] as PlaceFilter),
            retry: false
        })),
    // the place a level is - a parent with something inside it, so the page stays put
    placeQuery: (id: () => Uuid | undefined) =>
        useQuery(() => ({
            queryKey: ["place", id()],
            queryFn: ({ queryKey }) =>
                Promise.resolve({
                    id: queryKey[1],
                    name: "Parent",
                    childCount: 1
                } as unknown as Place),
            enabled: id() !== undefined,
            retry: false
        }))
} as never;

afterEach(() => {
    cleanup();
    setPlaceIdParam(undefined);
});

const place = (name: string) =>
    ({ id: name as Uuid, name, childCount: 1, mediaCount: 1 }) as unknown as Place;

const mount = () => {
    const queryClient = new QueryClient();

    render(() => (
        <QueryClientProvider client={queryClient}>
            <AuthContext value={signedIn()}>
                <ListingSettingsContext value={[{ labels: { places: true } }] as never}>
                    <PlacesContext value={placesService}>
                        <FullscreenProvider>
                            <Browse />
                        </FullscreenProvider>
                    </PlacesContext>
                </ListingSettingsContext>
            </AuthContext>
        </QueryClientProvider>
    ));
};

const listed = () => screen.queryAllByTestId("place").map(card => card.textContent);
const skeleton = () => screen.queryByTestId("skeleton");

describe("browsing places", () => {
    test("waits for the top of the tree, then lists it", async () => {
        let answer!: (places: Place[]) => void;
        fetchPlaces = () => new Promise(resolve => (answer = resolve));

        mount();

        expect(skeleton()).toBeInTheDocument();
        expect(listed()).toEqual([]);

        answer([place("France"), place("Italy")]);

        expect(await screen.findByText("Italy")).toBeInTheDocument();
        expect(listed()).toEqual(["France", "Italy"]);
        expect(skeleton()).not.toBeInTheDocument();
    });

    test("drilling in shows the next level's skeleton, not the last level's tiles", async () => {
        const answers = new Map<string, (places: Place[]) => void>();
        fetchPlaces = filter =>
            new Promise(resolve => answers.set(filter.parentId ?? "root", resolve));

        mount();

        answers.get("root")!([place("France")]);

        expect(await screen.findByText("France")).toBeInTheDocument();

        setPlaceIdParam(PARENT);

        await vi.waitFor(() => expect(answers.has(PARENT)).toBe(true));

        expect(skeleton()).toBeInTheDocument();
        expect(listed()).toEqual([]);

        answers.get(PARENT)!([place("Paris")]);

        expect(await screen.findByText("Paris")).toBeInTheDocument();
        expect(listed()).toEqual(["Paris"]);
    });

    test("says so when a level has nothing in it", async () => {
        fetchPlaces = () => Promise.resolve([]);

        mount();

        expect(await screen.findByText("No places here yet")).toBeInTheDocument();
    });

    test("says it could not load them, and tries again when asked", async () => {
        let attempts = 0;
        fetchPlaces = () => {
            attempts++;

            return attempts === 1
                ? Promise.reject(new Error("down"))
                : Promise.resolve([place("Spain")]);
        };

        mount();

        expect(await screen.findByText("Could not load places")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText("Spain")).toBeInTheDocument();
    });
});
