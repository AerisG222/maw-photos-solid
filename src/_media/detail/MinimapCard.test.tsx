import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, expect, test, vi } from "vitest";

import { AllSettingsProvider } from "../../_contexts/settings/AllSettingsProvider";
import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";
import { ApiProvider, answering } from "../../_testing/api";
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
