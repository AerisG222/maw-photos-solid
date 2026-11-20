import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { createRoot, createSignal } from "solid-js";
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../_contexts/FullscreenContext";
import { WithRouter } from "../_router/testing";
import { awaitQueries, useQuery } from "../_contexts/api/_queryHooks";
import { IMediaService } from "./services/IMediaService";
import { SlideshowService } from "./services/SlideshowService";
import ViewGrid from "./ViewGrid";
import { MediaContext } from "../_contexts/api/MediaContext";

/*
   The frame stays up while a grid loads. Gating the whole Layout on loading
   meant the toolbar was removed on the way into every category and drawn again
   when the photos landed - which read as the whole bar flashing.

   What is inside the bar and the rail is theirs to test, and they want half the
   application's contexts, so they are stood in for here.
*/
vi.mock("./Toolbar", () => ({ default: () => <nav data-testid="toolbar" /> }));
vi.mock("../_components/inspector/Inspector", () => ({ default: () => null }));
vi.mock("./usePrefetchNeighbors", () => ({ usePrefetchNeighbors: () => undefined }));
const mediaService = { setIsFavoriteMutation: {} } as never;

// the stage measures itself to place an open photo, which none of these have
beforeAll(() => {
    globalThis.ResizeObserver = class {
        observe() {
            /* nothing to report */
        }

        unobserve() {
            /* nothing to stop */
        }

        disconnect() {
            /* nothing to stop */
        }
    };
});

// put back: test files share these globals, and a listing behaves differently with one
const realResizeObserver = globalThis.ResizeObserver;

afterAll(() => {
    globalThis.ResizeObserver = realResizeObserver;
});

afterEach(() => {
    cleanup();
    setFeed("ann");
});

const service = {
    getMediaList: () => [],
    getActiveMedia: () => undefined,
    getActiveCategory: () => undefined,
    canRequestMore: () => false,
    isRequestingMore: () => false,
    requestMoreFailed: () => false,
    getEntryLinkByView: () => ({ href: "/" }),
    getMediaLinkByView: () => ({ href: "/" })
} as unknown as IMediaService;

const slideshow = { stop: () => undefined } as unknown as SlideshowService;

// what the grid waits on, answered by each test its own way - the service itself is handed nothing
let fetchMedia: (key: string) => Promise<unknown[]>;

// which feed the grid is showing - a test moves it
const [feed, setFeed] = createRoot(() => createSignal("ann"));

const Harness = () => {
    const media = useQuery(() => ({
        queryKey: ["media", feed()],
        queryFn: ({ queryKey }) => fetchMedia(queryKey[1]!),
        retry: false
    }));

    return (
        <ViewGrid
            mediaService={service}
            slideshowService={slideshow}
            showBreadcrumbsOnGrid={false}
            showBreadcrumbsOnMedia={false}
            awaitLoaded={() => awaitQueries([media])}
            loadKey={feed()}
            emptyState={<p>nothing here</p>}
        />
    );
};

const renderGrid = () => {
    const queryClient = new QueryClient();

    render(() => (
        <QueryClientProvider client={queryClient}>
            <WithRouter>
                <MediaContext value={mediaService}>
                    <FullscreenProvider>
                        <Harness />
                    </FullscreenProvider>
                </MediaContext>
            </WithRouter>
        </QueryClientProvider>
    ));
};

describe("a grid that is still loading", () => {
    test("keeps the same toolbar from the first frame to the last", async () => {
        let answer!: (media: unknown[]) => void;
        fetchMedia = () => new Promise(resolve => (answer = resolve));

        renderGrid();

        const during = await screen.findByTestId("toolbar");

        expect(screen.queryByText("nothing here")).toBeNull();

        answer([]);

        expect(await screen.findByText("nothing here")).toBeTruthy();
        expect(screen.getByTestId("toolbar")).toBe(during);
    });

    test("reports a failure in place of the photos, with the toolbar still there, and retries", async () => {
        let attempts = 0;
        fetchMedia = () => {
            attempts++;

            return attempts === 1 ? Promise.reject(new Error("nope")) : Promise.resolve([]);
        };

        renderGrid();

        expect(await screen.findByText("Could not load these photos")).toBeTruthy();
        expect(screen.getByTestId("toolbar")).toBeTruthy();
        expect(screen.queryByText("nothing here")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: /try again/i }));

        expect(await screen.findByText("nothing here")).toBeTruthy();
    });

    test("another feed brings the skeleton back, rather than the last feed's photos", async () => {
        const answers = new Map<string, (media: unknown[]) => void>();
        fetchMedia = key => new Promise(resolve => answers.set(key, resolve));

        renderGrid();

        await vi.waitFor(() => expect(answers.has("ann")).toBe(true));
        answers.get("ann")!([]);

        expect(await screen.findByText("nothing here")).toBeTruthy();

        setFeed("bob");

        await vi.waitFor(() => expect(answers.has("bob")).toBe(true));

        expect(screen.queryByText("nothing here")).toBeNull();

        answers.get("bob")!([]);

        expect(await screen.findByText("nothing here")).toBeTruthy();
    });
});
