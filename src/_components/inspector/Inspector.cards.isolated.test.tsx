import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { Component, createMemo, flush, untrack } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { MediaBreakpointProvider } from "../../_contexts/MediaBreakpointContext";
import { ShortcutProvider } from "../../_contexts/ShortcutContext";
import { MediaSettingsProvider } from "../../_contexts/settings/MediaSettingsContext";
import { Media } from "../../_models/Media";
import { MediaViewGrid } from "../../_models/MediaView";
import { useQuery } from "../../_contexts/api/_queryHooks";
import { ApiProvider, testQueryClient } from "../../_testing/api";
import { atWidth } from "../../_testing/breakpoints";
import { tooltipOf } from "../../_testing/tooltip";
import Inspector from "./Inspector";
import { InspectorCardProps } from "./registry";

/*
   One card, standing in for the real ones. Its body derives from the
   photograph and reads that untracked, as each real card does when it builds
   its queries from the photo's id - solid-query reads a query's options memo
   that way as it sets up.
*/
const ProbeCard: Component<InspectorCardProps> = props => {
    const options = createMemo(() => props.activeMedia?.id);
    const id = untrack(options);

    return <p>{`card for ${String(id)}`}</p>;
};

vi.mock("./registry", async importOriginal => ({
    ...(await importOriginal<typeof import("./registry")>()),
    applicableCards: (context: { media: unknown }) =>
        context.media
            ? [
                  {
                      id: "who",
                      title: "Probe",
                      icon: "",
                      appliesTo: () => true,
                      component: ProbeCard
                  }
              ]
            : []
}));

afterEach(() => {
    cleanup();
    localStorage.clear();
});

const button = (tooltip: RegExp) =>
    screen.getAllByRole("button").find(el => tooltip.test(tooltipOf(el)))!;

describe("a card opened while the photograph is still on its way", () => {
    /*
       Stepping to a photo while the list behind it is asked again leaves the
       photo pending. A card opened then used to be made at once and read it
       outside any tracking, which Solid refuses - and with no error boundary of
       its own, that took the whole page down. It waits in its own boundary now.
    */
    test("waits for it, and is then made with it", async () => {
        atWidth(1280);

        const queryClient = testQueryClient();
        let asked = 0;
        let land!: () => void;

        // the photo as the page has it: read from a query, which is then asked again
        const Page = () => {
            const photo = useQuery(() => ({
                queryKey: ["photo"],
                queryFn: () => {
                    asked++;

                    return asked === 1
                        ? Promise.resolve({ id: "photo-1" } as unknown as Media)
                        : new Promise<Media>(resolve => {
                              land = () => resolve({ id: "photo-2" } as unknown as Media);
                          });
                }
            }));

            return (
                <Inspector
                    view={MediaViewGrid}
                    activeCategory={undefined}
                    activeMedia={photo.data}
                />
            );
        };

        render(() => (
            <ApiProvider client={queryClient}>
                <ShortcutProvider>
                    <MediaSettingsProvider>
                        <MediaBreakpointProvider>
                            <Page />
                        </MediaBreakpointProvider>
                    </MediaSettingsProvider>
                </ShortcutProvider>
            </ApiProvider>
        ));

        fireEvent.click(button(/Show . Hide the Inspector/));
        flush();

        // the card is offered once there is a photograph to describe
        await vi.waitFor(() => expect(button(/^Probe$/)).toBeDefined());

        void queryClient.invalidateQueries({ queryKey: ["photo"] });
        await new Promise(resolve => setTimeout(resolve, 10));

        fireEvent.click(button(/^Probe$/));
        flush();

        land();

        expect(await screen.findByText("card for photo-2")).toBeInTheDocument();
    });
});
