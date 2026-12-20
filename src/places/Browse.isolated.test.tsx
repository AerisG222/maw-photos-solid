import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { For, createRoot, createSignal } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../_contexts/FullscreenContext";
import { PlaceFilter } from "../_contexts/api/places";
import { Place } from "../_models/Place";
import { Uuid } from "../_models/Uuid";
import { ListingSettingsContext } from "../_contexts/settings/ListingSettingsContext";
import { ApiProvider, answering, failure } from "../_testing/api";
import Browse from "./Browse";

// the cards, the chain, the dialogs and the toolbar are theirs to test; what is listed is this screen's
vi.mock("./components/PlaceCard", () => ({
    default: (props: { place: Place }) => <div data-testid="place">{props.place.name}</div>
}));
vi.mock("./components/PlaceChain", () => ({ default: () => null }));
vi.mock("./usePlaceMediaLink", () => ({
    usePlaceMediaLink: () => (id: string) => ({
        to: "/places/{-$placeId}/media",
        params: { placeId: id }
    })
}));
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

// the places, as the API answers them - each test its own way
let fetchPlaces: (filter: PlaceFilter) => unknown;

const PARENT = "3f2504e0-4f89-41d3-9a0c-0305e82c3301" as Uuid;

/*
   A level of the tree is asked for by its parent; the parent itself is asked
   for by id, and is a place with something inside it, so the page stays put.
*/
const answerPlaces = (path: string) => {
    const [route, query] = path.split("?");

    if (route === "places") {
        const asked = new URLSearchParams(query);

        return fetchPlaces({
            parentId: (asked.get("parent") ?? undefined) as Uuid | undefined,
            search: asked.get("q") ?? ""
        });
    }

    const id = /^places\/([^/]+)$/.exec(route!)?.[1];

    return id ? { id, name: "Parent", childCount: 1 } : failure(404);
};

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    setPlaceIdParam(undefined);
});

const place = (name: string) =>
    ({ id: name as Uuid, name, childCount: 1, mediaCount: 1 }) as unknown as Place;

const mount = () => {
    answering(answerPlaces);

    render(() => (
        <ApiProvider>
            <ListingSettingsContext value={[{ labels: { places: true } }] as never}>
                <FullscreenProvider>
                    <Browse />
                </FullscreenProvider>
            </ListingSettingsContext>
        </ApiProvider>
    ));
};

const listed = () => screen.queryAllByTestId("place").map(card => card.textContent);
const skeleton = () => screen.queryByTestId("skeleton");

describe("browsing places", () => {
    test("waits for the top of the tree, then lists it", async () => {
        let answer: ((places: Place[]) => void) | undefined;
        fetchPlaces = () => new Promise(resolve => (answer = resolve));

        mount();

        await vi.waitFor(() => expect(answer).toBeDefined());
        expect(skeleton()).toBeInTheDocument();
        expect(listed()).toEqual([]);

        answer!([place("France"), place("Italy")]);

        expect(await screen.findByText("Italy")).toBeInTheDocument();
        expect(listed()).toEqual(["France", "Italy"]);
        expect(skeleton()).not.toBeInTheDocument();
    });

    test("drilling in shows the next level's skeleton, not the last level's tiles", async () => {
        const answers = new Map<string, (places: Place[]) => void>();
        fetchPlaces = filter =>
            new Promise(resolve => answers.set(filter.parentId ?? "root", resolve));

        mount();

        await vi.waitFor(() => expect(answers.has("root")).toBe(true));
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
        fetchPlaces = () => [];

        mount();

        expect(await screen.findByText("No places here yet")).toBeInTheDocument();
    });

    test("says it could not load them, and tries again when asked", async () => {
        let attempts = 0;
        fetchPlaces = () => (++attempts === 1 ? failure() : [place("Spain")]);

        mount();

        expect(await screen.findByText("Could not load places")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText("Spain")).toBeInTheDocument();
    });
});
