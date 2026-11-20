import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createRoot, createSignal, flush } from "solid-js";
import { QueryClient, QueryClientProvider } from "@tanstack/solid-query";
import { afterEach, describe, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../_contexts/FullscreenContext";
import { WithRouter } from "../_router/testing";
import { Media } from "../_models/Media";
import { RestrictedMedia } from "../_models/RestrictedMedia";
import { Uuid } from "../_models/Uuid";
import { IMapsMediaService } from "./services/IMapsMediaService";
import ViewBulkEdit from "./ViewBulkEdit";
import { MediaContext } from "../_contexts/api/MediaContext";
import { CategoriesContext } from "../_contexts/api/CategoriesContext";

// what the sidebar was last told, and its buttons, without drawing it
const sidebar: { selectedCount?: number; onSelectAll?: () => void; onDeselectAll?: () => void } =
    {};

vi.mock("./Toolbar", () => ({ default: () => <nav /> }));
vi.mock("./bulk-edit/BulkEditPreview", () => ({ default: () => null }));
vi.mock("../_components/categories/StickyCategoryHeader", () => ({ default: () => null }));
vi.mock("./bulk-edit/BulkEditSidebar", () => ({
    default: (props: typeof sidebar) => {
        Object.defineProperty(sidebar, "selectedCount", {
            get: () => props.selectedCount,
            configurable: true
        });
        // eslint-disable-next-line solid/reactivity -- handed to the test, which calls it as a click would
        sidebar.onSelectAll = () => props.onSelectAll?.();
        // eslint-disable-next-line solid/reactivity -- as above
        sidebar.onDeselectAll = () => props.onDeselectAll?.();

        return null;
    }
}));
vi.mock("../_components/overlay/SidePanel", () => ({
    usePanelShape: () => ({ docked: () => true })
}));
vi.mock("./services/_navigation", () => ({ useGoTo: () => () => undefined }));

// the restrictions answer, which lands after the media - see the projection in the view
const [restricted, setRestricted] = createRoot(() => createSignal<RestrictedMedia[]>([]));

const idle = () => ({ isPending: false, mutate: vi.fn(), reset: vi.fn() });

const mediaService = {
    rolesQuery: () => ({ data: ["admin"] }),
    categoryRestrictionsQuery: () => ({
        isError: false,
        get data() {
            return restricted();
        }
    }),
    bulkGpsOverrideMutation: idle(),
    bulkClearGpsOverrideMutation: idle(),
    bulkSetMediaRolesMutation: idle(),
    bulkClearMediaRolesMutation: idle()
} as never;
const categoriesService = {
    categoryRolesQuery: () => ({ isError: false, data: [] }),
    setCategoryRolesMutation: idle()
} as never;

afterEach(cleanup);

const photo = (id: string) =>
    ({ id: id as Uuid, slug: id, type: "photo", files: [] }) as unknown as Media;

const photos = [photo("a"), photo("b"), photo("c")];

const service = {
    getMediaList: () => photos,
    mediaWithGps: () => [],
    preferredGpsLocation: () => undefined,
    getActiveCategory: () => undefined,
    getActiveMedia: () => undefined,
    getEntryLinkByView: () => ({ href: "/" })
} as unknown as IMapsMediaService;

const tile = (id: string) => document.querySelector<HTMLElement>(`[data-media-id="${id}"]`)!;
const box = (id: string) => tile(id).querySelector<HTMLInputElement>("input[type=checkbox]")!;

const mount = () => {
    setRestricted([]);
    flush();

    // the boundary around the photos retries through the client
    const queryClient = new QueryClient();

    render(() => (
        <QueryClientProvider client={queryClient}>
            <WithRouter>
                <MediaContext value={mediaService}>
                    <CategoriesContext value={categoriesService}>
                        <FullscreenProvider>
                            {/* the service is handed its photos directly, so there is nothing to wait for */}
                            <ViewBulkEdit mediaService={service} awaitLoaded={() => undefined} />
                        </FullscreenProvider>
                    </CategoriesContext>
                </MediaContext>
            </WithRouter>
        </QueryClientProvider>
    ));
    flush();
};

describe("choosing photos to edit", () => {
    test("a click chooses one, and its tile stays the element it was", () => {
        mount();
        const before = tile("b");

        fireEvent.click(before);

        expect(box("b").checked).toBe(true);
        expect(box("a").checked).toBe(false);
        expect(sidebar.selectedCount).toBe(1);
        expect(tile("b")).toBe(before);
    });

    test("a shift-click chooses the range from the last photo clicked", () => {
        mount();

        fireEvent.click(tile("a"));
        fireEvent.click(tile("c"), { shiftKey: true });

        expect([box("a"), box("b"), box("c")].map(b => b.checked)).toEqual([true, true, true]);
        expect(sidebar.selectedCount).toBe(3);
    });

    test("survives the restrictions landing, without the tiles being drawn again", () => {
        mount();
        fireEvent.click(tile("a"));
        const before = tile("a");

        setRestricted([
            {
                mediaId: "hidden" as Uuid,
                mediaSlug: "hidden",
                isVisibleToYou: false
            } as unknown as RestrictedMedia
        ]);
        flush();

        expect(tile("a")).toBe(before);
        expect(box("a").checked).toBe(true);
        expect(sidebar.selectedCount).toBe(1);
    });

    test("select all and deselect all", () => {
        mount();

        sidebar.onSelectAll?.();
        flush();
        expect(sidebar.selectedCount).toBe(3);

        sidebar.onDeselectAll?.();
        flush();
        expect(sidebar.selectedCount).toBe(0);
        expect(box("a").checked).toBe(false);
    });
});
