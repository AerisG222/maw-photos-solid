import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createRoot, createSignal } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Media } from "../../_models/Media";
import { Place, PlaceKindCity, PlaceKindCountry } from "../../_models/Place";
import { Uuid } from "../../_models/Uuid";
import { WithRouter } from "../../_router/testing";
import { ApiProvider, answering, failure } from "../../_testing/api";
import WhereCard from "./WhereCard";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const media = (id: string) => ({ id: id as Uuid }) as unknown as Media;

const place = (id: string, name: string, kind: Place["kind"]) =>
    ({
        id: id as Uuid,
        parentId: null,
        kind,
        name,
        slug: id,
        mediaCount: 3,
        ancestorNames: [],
        coverUrl: null,
        coverMediaId: null
    }) as unknown as Place;

// each photo's places, as the api answers them - each test its own way
let answerPlaces: (mediaId: string) => unknown;

const mount = (first = "a") => {
    answering(path => {
        const match = /^media\/([^/]+)\/places/.exec(path);

        // nothing nearby - NearbyLandmarks has tests of its own
        if (/^media\/[^/]+\/landmarks/.test(path)) {
            return [];
        }

        return match ? answerPlaces(match[1] ?? "") : failure(404);
    });

    const [active, setActive] = createRoot(() => createSignal(media(first)));

    render(() => (
        <ApiProvider>
            <WithRouter>
                <WhereCard activeMedia={active()} />
            </WithRouter>
        </ApiProvider>
    ));

    return { setActive };
};

describe("where a photograph was taken", () => {
    test("waits for the answer, then lists the places broadest first", async () => {
        let land!: () => void;
        answerPlaces = () =>
            new Promise(resolve => {
                land = () =>
                    resolve([
                        place("city", "Boston", PlaceKindCity),
                        place("country", "United States", PlaceKindCountry)
                    ]);
            });

        mount();
        await vi.waitFor(() => expect(land).toBeDefined());
        expect(screen.queryByRole("list", { name: "Where this was taken" })).toBeNull();

        land();

        const names = (await screen.findAllByRole("listitem")).map(item => item.textContent);
        expect(names[0]).toContain("United States");
        expect(names[1]).toContain("Boston");
    });

    test("says so when nowhere was recognized", async () => {
        answerPlaces = () => [];

        mount();

        expect(await screen.findByText(/Nowhere the geocoder recognized/)).toBeInTheDocument();
    });

    test("says it could not load them, and asks again when told to", async () => {
        let fail = true;
        answerPlaces = () => (fail ? failure(500) : [place("city", "Boston", PlaceKindCity)]);

        mount();

        expect(await screen.findByText("Could not load where this was taken")).toBeInTheDocument();

        fail = false;
        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText("Boston")).toBeInTheDocument();
    });

    test("shows the next photograph's places, not the last one's", async () => {
        answerPlaces = id =>
            id === "a"
                ? [place("city-a", "Boston", PlaceKindCity)]
                : [place("city-b", "Lisbon", PlaceKindCity)];

        const { setActive } = mount();
        expect(await screen.findByText("Boston")).toBeInTheDocument();

        setActive(media("b"));

        expect(await screen.findByText("Lisbon")).toBeInTheDocument();
        expect(screen.queryByText("Boston")).toBeNull();
    });
});
