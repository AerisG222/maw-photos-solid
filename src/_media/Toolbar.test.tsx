import { WithRouter } from "../_router/testing";
import { cleanup, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";

import { AppSettingsProvider } from "../_contexts/settings/AppSettingsContext";
import { MediaBreakpointProvider } from "../_contexts/MediaBreakpointContext";
import { MediaSettingsProvider } from "../_contexts/settings/MediaSettingsContext";
import { ShortcutProvider } from "../_contexts/ShortcutContext";
import { bulkEditView, gridView, mapView } from "../category/_routes";
import { Category } from "../_models/Category";
import { IMediaService } from "./services/IMediaService";
import { AuthContext } from "../_contexts/AuthContext";
import Toolbar from "./Toolbar";
import { ApiProvider } from "../_testing/api";
import { signedIn } from "../_testing/auth";
import { atWidth } from "../_testing/breakpoints";
import { tooltipOf } from "../_testing/tooltip";

/*
   Which views a feed offers, and at which widths.

   A phone used to be offered the grid and nothing else. Three of the four
   hidden views were hidden because there was nowhere to put the chrome, which
   is a reason to fix the chrome rather than remove the view - and they are
   offered everywhere now.

   Bulk edit is the exception, and the exception is the point of this file:
   picking photographs and typing one set of coordinates for all of them needs
   the selection and the form in view at the same time, so it is offered only
   where the tools dock beside the grid rather than covering it.
*/

// bulk edit is for those who may use some of it, so who the reader is can be switched per test
const admin = { isAdmin: true, permissions: [] as string[] };
const auth = { status: admin };

// the route builders ask a category for its year and slug
const category = { year: 2019, slug: "a-category" } as unknown as Category;

const service = {
    getMediaList: () => [],
    getActiveCategory: () => category,
    getActiveMedia: () => undefined,
    navigateToMedia: () => undefined,
    firstMediaRedirect: () => undefined,
    getAvailableViews: () => [gridView, mapView, bulkEditView],
    getEntryLinkByView: () => ({ href: "/" }),
    getMediaLinkByView: () => ({ href: "/" }),
    canRequestMore: () => false,
    isRequestingMore: () => false,
    requestMoreFailed: () => false,
    requestMore: () => undefined,
    canDownloadCategory: () => false,
    moveNext: () => undefined,
    movePrevious: () => undefined,
    isActiveMediaFirst: () => true,
    isActiveMediaLast: () => true
} as unknown as IMediaService;

const toolbar = (width: number, mediaService = service) => {
    atWidth(width);

    const bar = () => (
        <Toolbar mediaService={mediaService} activeCategory={category} activeMedia={undefined}>
            <button>a control</button>
        </Toolbar>
    );

    render(() => (
        <ApiProvider>
            <WithRouter>
                <AuthContext value={signedIn({ accountStatus: auth.status })}>
                    <AppSettingsProvider>
                        <ShortcutProvider>
                            <MediaSettingsProvider>
                                <MediaBreakpointProvider>{bar()}</MediaBreakpointProvider>
                            </MediaSettingsProvider>
                        </ShortcutProvider>
                    </AppSettingsProvider>
                </AuthContext>
            </WithRouter>
        </ApiProvider>
    ));
};

const offered = () => screen.queryAllByRole("link").map(tooltipOf);

afterEach(() => {
    cleanup();
    localStorage.clear();
    vi.unstubAllGlobals();
    auth.status = admin;
});

describe("which views a feed offers", () => {
    test("a desk gets all four", () => {
        toolbar(1280);

        expect(offered().some(t => /bulk/i.test(t))).toBe(true);
    });

    /*
       The tools would have to come over the grid below `lg`, so entering a
       location would mean covering the very photographs it is being entered
       for.
    */
    test("a phone is not offered bulk edit", () => {
        toolbar(390);

        expect(offered().some(t => /bulk/i.test(t))).toBe(false);
    });

    test("nor is a tablet, where the tools still cannot dock", () => {
        toolbar(820);

        expect(offered().some(t => /bulk/i.test(t))).toBe(false);
    });

    // every edit it makes would be refused, and the view sends them back to the grid
    test("nor is a reader who may use none of it, at any width", () => {
        auth.status = { isAdmin: false, permissions: ["place:edit"] };
        toolbar(1280);

        const titles = offered().join(" ").toLowerCase();

        expect(titles).not.toMatch(/bulk/);
        expect(titles).toContain("grid");
        expect(titles).toContain("map");
    });

    test.each(["gps:edit", "category:share"])("but one with %s is", permission => {
        auth.status = { isAdmin: false, permissions: [permission] };
        toolbar(1280);

        expect(offered().some(t => /bulk/i.test(t))).toBe(true);
    });

    // the three that were only ever hidden for want of somewhere to put the chrome
    test("but a phone keeps every other view", () => {
        toolbar(390);

        const titles = offered().join(" ").toLowerCase();

        expect(titles).toContain("grid");
        expect(titles).toContain("map");
    });
});

/*
   Random, and a feed without its media / categories switch, offer the grid
   alone, so no view links are drawn. The divider that followed them was then
   the first thing in the bar - a gap at the top with nothing to divide.
*/
describe("a bar with only one view", () => {
    test("starts with its controls, not a divider", () => {
        toolbar(1280, { ...service, getAvailableViews: () => [gridView] });

        expect(offered()).toEqual([]);
        expect(screen.getByText("a control").parentElement?.firstElementChild?.tagName).toBe(
            "BUTTON"
        );
    });

    test("still divides its controls from the views when there are views", () => {
        toolbar(1280);

        expect(
            screen.getByText("a control").previousElementSibling?.classList.contains("divider")
        ).toBe(true);
    });
});
