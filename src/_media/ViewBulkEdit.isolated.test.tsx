import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../_contexts/FullscreenContext";
import { WithRouter } from "../_router/testing";
import { Media } from "../_models/Media";
import { RestrictedMedia } from "../_models/RestrictedMedia";
import { Uuid } from "../_models/Uuid";
import { IMapsMediaService } from "./services/IMapsMediaService";
import ViewBulkEdit from "./ViewBulkEdit";
import { queryKeys } from "../_contexts/api/_queryKeys";
import { ApiProvider, answering, failure, testQueryClient } from "../_testing/api";

// what the sidebar was last told, and its buttons, without drawing it
const sidebar: {
    selectedCount?: number;
    gpsMessage?: string;
    onSelectAll?: () => void;
    onDeselectAll?: () => void;
    onSave?: (gps: { latitude: number; longitude: number }) => Promise<void>;
} = {};

vi.mock("./Toolbar", () => ({ default: () => <nav /> }));
vi.mock("./bulk-edit/BulkEditPreview", () => ({ default: () => null }));
vi.mock("../_components/categories/StickyCategoryHeader", () => ({ default: () => null }));
vi.mock("./bulk-edit/BulkEditSidebar", () => ({
    default: (props: typeof sidebar) => {
        Object.defineProperty(sidebar, "selectedCount", {
            get: () => props.selectedCount,
            configurable: true
        });
        Object.defineProperty(sidebar, "gpsMessage", {
            get: () => props.gpsMessage,
            configurable: true
        });
        // eslint-disable-next-line solid/reactivity -- handed to the test, which calls it as a click would
        sidebar.onSelectAll = () => props.onSelectAll?.();
        // eslint-disable-next-line solid/reactivity -- as above
        sidebar.onDeselectAll = () => props.onDeselectAll?.();
        // eslint-disable-next-line solid/reactivity -- as above
        sidebar.onSave = gps => props.onSave!(gps);

        return null;
    }
}));
vi.mock("../_components/overlay/SidePanel", () => ({
    usePanelShape: () => ({ docked: () => true })
}));
vi.mock("./services/_navigation", () => ({ useGoTo: () => () => undefined }));

const CATEGORY = "cat-1" as Uuid;

/*
   The roles, and the category's restrictions, as the cache holds them. A test
   writes new restrictions in as an answer landing after the media would - see
   the projection in the view.
*/
let client = testQueryClient();

const land = (restricted: RestrictedMedia[]) =>
    client.setQueryData(queryKeys.restrictions.category(CATEGORY), restricted);

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const photo = (id: string) =>
    ({ id: id as Uuid, slug: id, type: "photo", files: [] }) as unknown as Media;

const photos = [photo("a"), photo("b"), photo("c")];

const service = {
    getMediaList: () => photos,
    mediaWithGps: () => [],
    preferredGpsLocation: () => undefined,
    getActiveCategory: () => ({
        id: CATEGORY,
        name: "A Trip",
        effectiveDate: new Date(2020, 0, 1)
    }),
    getActiveMedia: () => undefined,
    getEntryLinkByView: () => ({ href: "/" })
} as unknown as IMapsMediaService;

const tile = (id: string) => document.querySelector<HTMLElement>(`[data-media-id="${id}"]`)!;
const box = (id: string) => tile(id).querySelector<HTMLInputElement>("input[type=checkbox]")!;

const mount = () => {
    client = testQueryClient();
    client.setQueryData(queryKeys.roles.all(), ["admin"]);
    client.setQueryData(queryKeys.categories.roles(CATEGORY), []);
    land([]);
    answering(path => (path === "roles" ? ["admin"] : []));

    render(() => (
        <ApiProvider client={client}>
            <WithRouter>
                <FullscreenProvider>
                    {/* the service is handed its photos directly, so there is nothing to wait for */}
                    <ViewBulkEdit mediaService={service} awaitLoaded={() => undefined} />
                </FullscreenProvider>
            </WithRouter>
        </ApiProvider>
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

        land([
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

describe("saving a location for the chosen photos", () => {
    /*
       Cleared at once, as the save assumes success. Written beside the save,
       Solid held it until the save and its refetches landed, and the photos
       stayed chosen for seconds after the button was pressed.
    */
    test("lets go of them before the server has answered", async () => {
        mount();
        let answer!: () => void;
        answering(path =>
            path === "media/bulk-gps-override"
                ? new Promise(resolve => (answer = () => resolve({})))
                : []
        );

        sidebar.onSelectAll?.();
        flush();
        expect(sidebar.selectedCount).toBe(3);

        const saving = sidebar.onSave!({ latitude: 41.69, longitude: -70.2 });
        await vi.waitFor(() => expect(answer).toBeDefined());
        flush();

        expect(sidebar.selectedCount).toBe(0);
        expect(box("a").checked).toBe(false);

        answer();
        await saving;
    });

    const refuseWhile = async (meanwhile: () => void) => {
        mount();
        let refuse!: () => void;
        answering(path =>
            path === "media/bulk-gps-override"
                ? new Promise(resolve => (refuse = () => resolve(failure(500))))
                : []
        );

        fireEvent.click(tile("a"));
        fireEvent.click(tile("b"));

        const saving = sidebar.onSave!({ latitude: 41.69, longitude: -70.2 });
        await vi.waitFor(() => expect(refuse).toBeDefined());
        flush();

        meanwhile();
        refuse();
        await saving;
        await vi.waitFor(() => expect(sidebar.gpsMessage).toContain("could not be changed"));
        flush();

        return [box("a"), box("b"), box("c")].map(b => b.checked);
    };

    test("says so when it is refused, and chooses them again", async () => {
        expect(await refuseWhile(() => undefined)).toEqual([true, true, false]);
    });

    test("leaves alone what was chosen since", async () => {
        expect(await refuseWhile(() => fireEvent.click(tile("c")))).toEqual([false, false, true]);
    });
});
