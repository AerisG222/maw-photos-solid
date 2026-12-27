import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, expect, test, vi } from "vitest";

import { AllSettingsProvider } from "../../_contexts/settings/AllSettingsProvider";
import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";
import { ApiProvider, answering, failure } from "../../_testing/api";
import MinimapCard from "./MinimapCard";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

test("says so when google maps does not load, and asks again when told to", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    answering(() => ({}));

    const importLibrary = vi.fn(() => Promise.reject(new Error("could not load")));

    vi.stubGlobal("google", { maps: { importLibrary } });

    render(() => (
        <ApiProvider>
            <AllSettingsProvider>
                <MinimapCard
                    activeCategory={undefined}
                    activeMedia={{ id: "a" as Uuid } as Media}
                />
            </AllSettingsProvider>
        </ApiProvider>
    ));

    expect(await screen.findByText("Could not load the map")).toBeInTheDocument();

    const before = importLibrary.mock.calls.length;

    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
    await vi.waitFor(() => expect(importLibrary.mock.calls.length).toBeGreaterThan(before));
});

// a 404 is how the api says so.  the map gives way to the words, rather than leaving a gap
test("says so when the photo has no location, and not when it has one", async () => {
    const located = { mediaId: "a", recorded: { latitude: 42.3, longitude: -71 }, override: null };

    vi.stubGlobal("google", { maps: { importLibrary: () => new Promise(() => undefined) } });
    answering(path => (path === "media/a/gps" ? located : failure(404)));

    const [media, setMedia] = createSignal({ id: "b", type: "photo" } as Media);
    const { container } = render(() => (
        <ApiProvider>
            <AllSettingsProvider>
                <MinimapCard activeCategory={undefined} activeMedia={media()} />
            </AllSettingsProvider>
        </ApiProvider>
    ));
    const map = () => container.querySelector("div.w-full");

    expect(await screen.findByText("No location for this photo.")).toBeInTheDocument();
    expect(map()).toHaveClass("hidden");

    setMedia({ id: "a", type: "photo" } as Media);

    expect(await screen.findByText("Open in Google Maps")).toBeInTheDocument();
    expect(screen.queryByText("No location for this photo.")).not.toBeInTheDocument();
    expect(map()).not.toHaveClass("hidden");

    setMedia({ id: "c", type: "video" } as Media);

    expect(await screen.findByText("No location for this video.")).toBeInTheDocument();
});
