import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { Place, PlaceKindCity } from "../../_models/Place";
import { Uuid } from "../../_models/Uuid";
import { ApiProvider, answering, failure } from "../../_testing/api";
import PlaceCoverDialog from "./PlaceCoverDialog";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const acton: Place = {
    id: "acton" as Uuid,
    parentId: null,
    kind: PlaceKindCity,
    name: "Acton",
    slug: "acton",
    mediaCount: 1,
    ancestorNames: [],
    coverUrl: "/cover.jpg",
    coverMediaId: "photo" as Uuid,
    childCount: 0
};

const photo = { id: "photo", files: [], slug: "photo", type: "photo" };

// one line reports both: a removal that failed stayed on screen over the cover chosen next
test("an error goes once something else is tried", async () => {
    answering((path, init) => {
        if (init?.method === "DELETE") {
            return failure();
        }

        if (path.startsWith("places/acton/media")) {
            return { results: [photo], hasMoreResults: false, nextOffset: 0 };
        }

        return init?.method === "GET" ? failure(404) : { ...acton };
    });

    render(() => (
        <ApiProvider>
            <PlaceCoverDialog place={acton} onClose={() => undefined} />
        </ApiProvider>
    ));

    const candidate = await screen.findByTitle("Publish as the cover");
    expect(candidate).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(screen.getByRole("button", { name: "Remove Cover" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();

    fireEvent.click(candidate);
    await vi.waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
});
