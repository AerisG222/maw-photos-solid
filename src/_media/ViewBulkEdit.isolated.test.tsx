import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { FullscreenProvider } from "../_contexts/FullscreenContext";
import { WithRouter } from "../_router/testing";
import { Media } from "../_models/Media";
import { RestrictedMedia } from "../_models/RestrictedMedia";
import { Uuid } from "../_models/Uuid";
import { GpsDetail } from "../_models/GpsDetail";
import { BulkEditFilter } from "./bulk-edit/BulkEditFilterCard";
import { IMapsMediaService } from "./services/IMapsMediaService";
import ViewBulkEdit from "./ViewBulkEdit";
import { queryKeys } from "../_contexts/api/_queryKeys";
import { ApiProvider, answering, failure, testQueryClient } from "../_testing/api";
import { siteGroup } from "../_testing/groups";
import { signedIn } from "../_testing/auth";
import { AuthContext } from "../_contexts/AuthContext";

// what the sidebar was last told, and its buttons, without drawing it
const sidebar: {
    selectedCount?: number;
    gpsMessage?: string;
    onFilterChange?: (filter: BulkEditFilter) => void;
    onGroupedChange?: (isGrouped: boolean) => void;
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
        // eslint-disable-next-line solid/reactivity -- as above
        sidebar.onFilterChange = filter => props.onFilterChange!(filter);
        // eslint-disable-next-line solid/reactivity -- as above
        sidebar.onGroupedChange = isGrouped => props.onGroupedChange!(isGrouped);

        return null;
    }
}));
vi.mock("../_components/overlay/SidePanel", () => ({
    usePanelShape: () => ({ docked: () => true })
}));
vi.mock("./services/_navigation", () => ({ useGoTo: () => () => undefined }));

const CATEGORY = "cat-1" as Uuid;

/*
   The groups, and the category's restrictions, as the cache holds them. A test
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

const pin = (id: string, label: string) =>
    tile(id).querySelector<HTMLElement>(`button[aria-label="${label}"]`);

const admin = { isAdmin: true, permissions: [] as string[] };

const mount = (mediaService = service, accountStatus = admin) => {
    client = testQueryClient();
    client.setQueryData(queryKeys.groups.all(), [siteGroup("admin")]);
    client.setQueryData(queryKeys.categories.groups(CATEGORY), []);
    land([]);
    answering(path => (path === "groups" ? [siteGroup("admin")] : []));

    render(() => (
        <ApiProvider client={client}>
            <WithRouter>
                <FullscreenProvider>
                    {/* the service is handed its photos directly, so there is nothing to wait for */}
                    <AuthContext value={signedIn({ accountStatus })}>
                        <ViewBulkEdit mediaService={mediaService} awaitLoaded={() => undefined} />
                    </AuthContext>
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

describe("where each photo's location comes from", () => {
    const here = { latitude: 50, longitude: 20 };
    const aKilometerAway = { latitude: 50.01, longitude: 20 };

    // a was moved, b never knew where it was, c is where its file says
    const located: Record<string, Omit<GpsDetail, "mediaId">> = {
        a: { recorded: aKilometerAway, override: here },
        b: { recorded: undefined, override: here },
        c: { recorded: here, override: undefined }
    };

    const locatedService = {
        ...service,
        mediaWithGps: () =>
            photos.map(media => ({ media, gps: { mediaId: media.id, ...located[media.id]! } }))
    };

    test("each tile says original, override or both, and how far apart", () => {
        mount(locatedService);

        expect(pin("a", "Copy Original Location")).toBeInTheDocument();
        expect(pin("a", "Copy GPS Override")).toBeInTheDocument();
        expect(tile("a")).toHaveTextContent("1.1 km");
        expect(pin("b", "Copy Original Location")).toBeNull();
        expect(pin("b", "Copy GPS Override")).toBeInTheDocument();
        expect(pin("c", "Copy Original Location")).toBeInTheDocument();
        expect(pin("c", "Copy GPS Override")).toBeNull();
    });

    test("each pin copies its own location, and leaves the selection alone", async () => {
        const writeText = vi.fn(() => Promise.resolve());
        vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
        mount(locatedService);

        fireEvent.click(pin("a", "Copy Original Location")!);
        expect(writeText).toHaveBeenLastCalledWith("50.01,20");
        await vi.waitFor(() => expect(pin("a", "Copied")).toBeInTheDocument());

        fireEvent.click(pin("a", "Copy GPS Override")!);
        expect(writeText).toHaveBeenLastCalledWith("50,20");

        expect(sidebar.selectedCount).toBe(0);
    });

    test("a copy that is refused says so", async () => {
        const writeText = () => Promise.reject(new Error("no permission"));
        vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
        mount(locatedService);

        fireEvent.click(pin("b", "Copy GPS Override")!);

        await vi.waitFor(() => expect(pin("b", "Copy Failed")).toBeInTheDocument());
    });

    test("grouped, each override has a header that selects the photos it moved far", () => {
        mount(locatedService);
        const order = () =>
            [...document.querySelectorAll<HTMLElement>("[data-media-id]")].map(
                t => t.dataset.mediaId
            );
        const before = tile("a");

        expect(document.querySelector("h2")).toBeNull();

        sidebar.onGroupedChange!(true);
        flush();

        const headers = [...document.querySelectorAll("h2")].map(h => h.textContent);
        expect(headers).toEqual([
            "2 media items at 50.00000, 20.00000",
            "1 media item without an override"
        ]);
        expect(order()).toEqual(["a", "b", "c"]);
        expect(tile("a")).toBe(before);

        const button = (name: string) =>
            [...document.querySelectorAll("button")].find(b => b.textContent === name)!;

        // b shares the override, but has no original to go back to
        fireEvent.click(button("Select 1 over 500 m"));
        expect([box("a"), box("b"), box("c")].map(b => b.checked)).toEqual([true, false, false]);

        fireEvent.click(button("Select Group"));
        expect([box("a"), box("b"), box("c")].map(b => b.checked)).toEqual([true, true, false]);
    });

    // so they can all be cleared without taking the only location b has
    test("the filter finds only the overrides with an original to go back to", () => {
        mount(locatedService);

        sidebar.onFilterChange!("movedByOverride");
        flush();
        sidebar.onSelectAll!();
        flush();

        expect(tile("a")).toBeInTheDocument();
        expect(tile("b")).toBeNull();
        expect(tile("c")).toBeNull();
        expect(sidebar.selectedCount).toBe(1);

        sidebar.onFilterChange!("withOverride");
        flush();
        expect(tile("b")).toBeInTheDocument();
        expect(tile("c")).toBeNull();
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

// refused by the API, which would show as a failure to somebody who did nothing wrong
describe("who may see the photos", () => {
    const askedAs = async (permission: string) => {
        cleanup();
        client = testQueryClient();
        const asked = answering(() => []);

        render(() => (
            <ApiProvider client={client}>
                <WithRouter>
                    <FullscreenProvider>
                        <AuthContext
                            value={signedIn({
                                accountStatus: { isAdmin: false, permissions: [permission] }
                            })}
                        >
                            <ViewBulkEdit mediaService={service} awaitLoaded={() => undefined} />
                        </AuthContext>
                    </FullscreenProvider>
                </WithRouter>
            </ApiProvider>
        ));
        flush();
        await new Promise(resolve => setTimeout(resolve, 20));

        return asked;
    };

    test("is not asked for a gps editor", async () => {
        // only whether the category is theirs
        expect(await askedAs("gps:edit")).toEqual([`GET categories/${CATEGORY}/submissions`]);
    });

    test("is for whoever shares the library", async () => {
        expect([...(await askedAs("category:share"))].sort()).toEqual([
            `GET categories/${CATEGORY}/groups`,
            `GET categories/${CATEGORY}/restrictions`,
            `GET categories/${CATEGORY}/submissions`,
            "GET groups"
        ]);
    });
});
