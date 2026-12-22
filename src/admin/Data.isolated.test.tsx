import { cleanup, fireEvent, render, screen, within } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../_contexts/FullscreenContext";
import { AdminSummary } from "../_models/AdminSummary";
import { ApiProvider, answering, failure } from "../_testing/api";
import Data from "./Data";

vi.mock("./components/Toolbar", () => ({ default: () => <nav /> }));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const summary: AdminSummary = {
    library: {
        categories: 12,
        media: 345,
        mediaWithoutCategory: 0,
        mediaWithoutLocation: 100,
        mediaWithLocationOverride: 20,
        types: [
            { type: "photo", media: 340, duration: 0 },
            { type: "video", media: 5, duration: 3725 }
        ]
    },
    files: {
        files: 700,
        bytes: 5_000_000_000,
        scales: [{ scale: "src", files: 345, bytes: 4_000_000_000 }]
    },
    locations: {
        total: 80,
        unused: 7,
        awaitingGeocode: 30,
        geocodedWithoutPlace: 1,
        mediaAwaitingCorrection: 0,
        places: 9,
        pointsOfInterest: 11,
        lastGeocoded: null
    },
    landmarks: {
        total: 60,
        shown: 50,
        types: 15,
        typesAwaitingFetch: 2,
        lastLookedUp: "2026-12-21T12:17:35Z"
    },
    landmarkAreas: {
        total: 40,
        lookedUp: 25,
        failed: 5,
        neverTried: 10,
        dueNow: 11,
        mediaWaiting: 99
    },
    people: { named: 6, unnamed: 0, setAside: 0, faces: 77, facesUnassigned: 3 },
    activity: { users: 4, comments: 8, favoriteMedia: 2, favoriteCategories: 13 },
    database: {
        bytes: 3_000_000,
        tables: [
            { name: "media", bytes: 2_000_000, rows: 345 },
            { name: "clan", bytes: 8192, rows: null }
        ]
    }
};

const mount = () =>
    render(() => (
        <ApiProvider>
            <FullscreenProvider>
                <Data />
            </FullscreenProvider>
        </ApiProvider>
    ));

const section = (name: string) => screen.findByRole("region", { name });

describe("the data summary", () => {
    test("says what each job has waiting, and how far it has got", async () => {
        const asked = answering(() => summary);
        mount();

        const geocoding = await section("Reverse geocoding");
        expect(geocoding).toHaveTextContent("30 locations waiting");
        expect(geocoding).toHaveTextContent("Last geocodedNever");
        expect(within(geocoding).getByRole<HTMLProgressElement>("progressbar").value).toBe(50);

        // failed areas are still to be done, as much as those never tried
        const landmarks = await section("Landmarks");
        expect(landmarks).toHaveTextContent("15 areas waiting");
        expect(within(landmarks).getByRole<HTMLProgressElement>("progressbar").value).toBe(25);
        expect(landmarks).toHaveTextContent("2026");

        expect(await section("GPS corrections")).toHaveTextContent("All done");
        expect(asked).toEqual(["GET stats/admin"]);
    });

    test("shows sizes and counts in the units they are read in", async () => {
        answering(() => summary);
        mount();

        expect(await section("Library")).toHaveTextContent("Type: video5 (1:02:05)");
        expect(await section("Files")).toHaveTextContent("5.00 GB");
        expect(await section("People & activity")).toHaveTextContent("Favorite categories13");

        const tables = screen.getByRole("table", { name: "Database tables" });
        expect(within(tables).getByRole("row", { name: "media 345 2.00 MB" })).toBeInTheDocument();
        // not analyzed yet, which is not the same as empty
        expect(within(tables).getByRole("row", { name: "clan - 8.19 KB" })).toBeInTheDocument();
    });

    test("says it could not load, and tries again when asked", async () => {
        let attempts = 0;
        answering(() => (++attempts === 1 ? failure() : summary));
        mount();

        expect(await screen.findByText("Could not load the data summary")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: /try again/i }));
        expect(await section("Library")).toHaveTextContent("345");
    });
});
