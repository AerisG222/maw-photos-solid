import { cleanup, render, screen, within } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../_contexts/FullscreenContext";
import { GpsOverrideReview } from "../_models/GpsOverrideReview";
import { Uuid } from "../_models/Uuid";
import { WithRouter } from "../_router/testing";
import { ApiProvider, answering, failure } from "../_testing/api";
import GpsOverrides from "./GpsOverrides";

vi.mock("./components/Toolbar", () => ({ default: () => <nav /> }));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const category: GpsOverrideReview = {
    categoryId: "c1" as Uuid,
    categoryName: "A Night Out",
    categoryYear: 2023,
    categorySlug: "a-night-out",
    mediaCount: 257,
    withRecorded: 250,
    overridden: 240,
    movedFar: 230,
    spotsBefore: 54,
    spotsAfter: 1,
    medianMeters: 1707.4,
    maxMeters: 45641
};

const mount = () =>
    render(() => (
        <ApiProvider>
            <WithRouter>
                <FullscreenProvider>
                    <GpsOverrides />
                </FullscreenProvider>
            </WithRouter>
        </ApiProvider>
    ));

test("lists each category with how far it was moved, and opens it in bulk edit", async () => {
    const asked = answering(() => [category]);
    mount();

    const table = await screen.findByRole("table", { name: "Categories to review" });

    expect(
        within(table).getByRole("row", {
            name: "2023 A Night Out 240 of 250 230 54 to 1 1.7 km 46 km"
        })
    ).toBeInTheDocument();
    expect(within(table).getByRole("link", { name: "A Night Out" })).toHaveAttribute(
        "href",
        "/categories/2023/a-night-out/bulk-edit"
    );
    expect(asked).toEqual(["GET stats/gps-overrides"]);
});

test("says so when there is nothing to review", async () => {
    answering(() => []);
    mount();

    expect(await screen.findByText("No overrides replace an original.")).toBeInTheDocument();
});

test("says it could not load", async () => {
    answering(() => failure());
    mount();

    expect(await screen.findByText("Could not load the GPS overrides")).toBeInTheDocument();
});
