import { createSignal } from "solid-js";
import { QueryClientProvider } from "@tanstack/solid-query";
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Media } from "../_models/Media";
import { MediaViewGrid } from "../_models/MediaView";
import { InspectorCardComments, InspectorCardIdType } from "../_models/InspectorCard";
import { Uuid } from "../_models/Uuid";
import { IMediaService } from "./services/IMediaService";
import { createAppQueryClient } from "../_contexts/api/queryClient";
import { AuthContext } from "../_contexts/AuthContext";
import { WindowSizeContext } from "../_contexts/WindowSizeContext";
import { queryKeys } from "../_contexts/api/_queryKeys";
import { MediaSettingsContext } from "../_contexts/settings/MediaSettingsContext";
import { ListingSettingsContext } from "../_contexts/settings/ListingSettingsContext";
import { signedIn } from "../_testing/auth";
import { usePrefetchNeighbors } from "./usePrefetchNeighbors";

const settings = {
    media: { inspectorOpen: true, inspectorCards: [] as string[] },
    listing: { highlightFaces: false }
};

const media = (id: string) =>
    ({ id: id as Uuid, slug: id, type: "photo", files: [] }) as unknown as Media;

const fetched: string[] = [];

const mount = (cards: InspectorCardIdType[], inspectorOpen = true) => {
    settings.media.inspectorOpen = inspectorOpen;
    settings.media.inspectorCards = cards;

    vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
        fetched.push(
            typeof input === "string" ? input : input instanceof URL ? input.href : input.url
        );

        return Promise.resolve(new Response("[]", { status: 200 }));
    });

    const [active, setActive] = createSignal(media("open"));
    const asked = { neighbors: 0 };
    const service = {
        getActiveMedia: () => active(),
        // each photo's neighbors named after it, so a new photo has new ones
        getNeighbors: () => {
            asked.neighbors++;

            return {
                previous: media(`${active().id}-previous`),
                next: media(`${active().id}-next`)
            };
        },
        getActiveCategory: () => undefined,
        canChooseCategoryTeaser: () => false
    } as unknown as IMediaService;

    const Probe = () => {
        usePrefetchNeighbors({ mediaService: service, view: MediaViewGrid });

        return null;
    };

    // the image sizes, as the boot gate would have loaded them before any photo opened
    const client = createAppQueryClient();
    client.setQueryData(queryKeys.config.scales(), []);

    render(() => (
        <QueryClientProvider client={client}>
            <AuthContext value={signedIn({ accountStatus: { status: "active", isAdmin: false } })}>
                <WindowSizeContext value={[{ width: 1920, height: 1080 }, {}]}>
                    <MediaSettingsContext value={[settings.media] as never}>
                        <ListingSettingsContext value={[settings.listing] as never}>
                            <Probe />
                        </ListingSettingsContext>
                    </MediaSettingsContext>
                </WindowSizeContext>
            </AuthContext>
        </QueryClientProvider>
    ));

    return { setActive, asked };
};

const settle = () => new Promise(resolve => setTimeout(resolve, 20));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    fetched.length = 0;
});

describe("the photos either side of the open one", () => {
    test("have the open cards' data fetched ahead", async () => {
        mount([InspectorCardComments]);
        await settle();

        expect(fetched.some(url => url.endsWith("media/open-next/comments"))).toBe(true);
        expect(fetched.some(url => url.endsWith("media/open-previous/comments"))).toBe(true);
    });

    // the EXIF card is closed, so its answer is not worth asking for yet
    test("but not a closed card's", async () => {
        mount([InspectorCardComments]);
        await settle();

        expect(fetched.some(url => url.endsWith("/metadata"))).toBe(false);
    });

    test("and nothing for the cards at all while the inspector is shut", async () => {
        mount([InspectorCardComments], false);
        await settle();

        expect(fetched).toEqual([]);
    });

    test("and again for the new neighbors when another photo opens", async () => {
        const { setActive } = mount([InspectorCardComments]);
        await settle();
        fetched.length = 0;

        setActive(media("another"));
        await settle();

        expect(fetched.some(url => url.endsWith("media/another-next/comments"))).toBe(true);
        expect(fetched.some(url => url.endsWith("media/another-previous/comments"))).toBe(true);
    });

    // favoriting replaces the open photo with a patched copy of itself
    test("but not again when the same photo is replaced by a copy of itself", async () => {
        const { setActive, asked } = mount([InspectorCardComments]);
        await settle();
        const before = asked.neighbors;

        setActive({ ...media("open"), isFavorite: true } as Media);
        await settle();

        expect(asked.neighbors).toBe(before);
    });
});
