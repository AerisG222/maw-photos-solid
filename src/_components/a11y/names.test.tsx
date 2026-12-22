import { WithRouter } from "../../_router/testing";
import type { JSX } from "@solidjs/web";
import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, test } from "vitest";

import { AppSettingsProvider } from "../../_contexts/settings/AppSettingsContext";
import { ShortcutProvider } from "../../_contexts/ShortcutContext";
import { MediaBreakpointProvider } from "../../_contexts/MediaBreakpointContext";
import { RouteDisplay } from "../../_models/RouteDisplay";

import IconButton from "../icon/IconButton";
import PrimaryNavCollapseButton from "../primary-nav/PrimaryNavCollapseButton";
import ToolbarCollapseButton from "../toolbar/ToolbarCollapseButton";
import ToolbarButton from "../toolbar/ToolbarButton";
import ToolbarLink from "../toolbar/ToolbarLink";

/*
   Every icon-only control says what it is, and what state it is in.

   All of these draw an icon and, at most, a label that is `hidden` until `md`
   *and* until toolbar labels are switched on - so for a phone reader they are
   an icon and a `title`.

   Worth being precise about what that was worth fixing. `title` *is* the
   last-resort fallback in the accessible-name algorithm, so the toolbar
   controls did have a name; these two tests passed before `aria-label` was
   added and are kept as regression guards rather than as proof of a fix. The
   case for the attribute is that `title` support varies across assistive
   technology and it is invisible on touch.

   The two that were genuinely broken are the ones that fail without the
   change: `IconButton` had no name of any kind - no title, no text, an icon
   and nothing else, drawing the favorite heart on every tile - and no toolbar
   toggle said whether it was switched on.
*/
const frame = (body: () => unknown) =>
    render(() => (
        <WithRouter>
            <AppSettingsProvider>
                <ShortcutProvider>
                    <MediaBreakpointProvider>{body() as JSX.Element}</MediaBreakpointProvider>
                </ShortcutProvider>
            </AppSettingsProvider>
        </WithRouter>
    ));

const route: RouteDisplay = {
    icon: "icon-[ic--round-image]",
    name: "Grid",
    tooltip: "Show the Grid"
};

afterEach(() => {
    cleanup();
    localStorage.clear();
});

describe("icon-only controls", () => {
    // passed before the change: `title` is the accname fallback. A guard, not a fix.
    test("a toolbar button is named", () => {
        frame(() => (
            <ToolbarButton
                icon="icon-[ic--round-filter-alt]"
                name="Favorites"
                tooltip="Show Favorites Only"
                clickHandler={() => undefined}
            />
        ));

        expect(screen.getByRole("button", { name: "Favorites" })).toBeInTheDocument();
    });

    // `active` on a toolbar button always means "switched on", never "selected"
    test("and states whether it is switched on", () => {
        frame(() => (
            <ToolbarButton
                icon="icon-[ic--round-filter-alt]"
                name="Favorites"
                tooltip="Show Favorites Only"
                active={true}
                clickHandler={() => undefined}
            />
        ));

        expect(screen.getByRole("button", { name: "Favorites" }).getAttribute("aria-pressed")).toBe(
            "true"
        );
    });

    test("a toolbar link is named, and says when it is the current page", () => {
        frame(() => <ToolbarLink link={{ href: "/" }} route={route} active={true} />);

        const link = screen.getByRole("link", { name: "Show the Grid" });

        expect(link).toHaveAttribute("aria-current", "page");
    });

    /*
       The one that had no name at all. It draws the favorite heart on every
       tile in the application, so a listing announced a row of bare "button"s.
    */
    test("an icon button is named, and says which way it will go", () => {
        frame(() => <IconButton label="Add to favorites" onClick={() => undefined} />);

        expect(screen.getByRole("button", { name: "Add to favorites" })).toBeInTheDocument();
    });

    /*
       The key is in the tooltip and not in the accessible name.

       A screen reader announces the action and reads the binding from its own
       list; repeating it in the name makes every heart announce as "add to
       favorites h". A pointer user has no other way to find out there is a
       key at all.
    */
    test("an icon button names its key to the pointer, not to the reader", () => {
        frame(() => (
            <IconButton label="Add to favorites" shortcutKeys={["h"]} onClick={() => undefined} />
        ));

        const button = screen.getByRole("button", { name: "Add to favorites" });

        expect(button).toHaveAttribute("title", "Add to favorites (H)");
    });

    /*
       And says nothing where nothing is bound. `h` acts on the photograph that
       is open; the hearts on a listing's tiles have no key behind them, so a
       tooltip claiming one would be a lie.
    */
    /*
       The open photograph's heart takes the styled tooltip, which states the
       key to assistive technology as `aria-keyshortcuts` - still not in the
       name - and shows it on keyboard focus, which `title` never did.
    */
    test("with the styled tooltip, the key is stated beside the name, not in it", async () => {
        frame(() => (
            <IconButton
                label="Add to favorites"
                shortcutKeys={["h"]}
                styledTooltip
                onClick={() => undefined}
            />
        ));

        const button = screen.getByRole("button", { name: "Add to favorites" });

        expect(button).toHaveAttribute("aria-keyshortcuts", "h");
        expect(button).not.toHaveAttribute("title");

        fireEvent.focus(button);

        const tooltip = await screen.findByRole("tooltip");

        expect(tooltip).toHaveTextContent("Add to favorites");
        expect(tooltip.querySelector("kbd")).toHaveTextContent("H");
    });

    test("and claims no key where none is bound", () => {
        frame(() => <IconButton label="Add to favorites" onClick={() => undefined} />);

        expect(screen.getByRole("button")).toHaveAttribute("title", "Add to favorites");
    });

    // the tooltip only describes a control, and an arrow was all these had to be named by
    test("the buttons that collapse the navigation and the toolbar are named", () => {
        frame(() => (
            <>
                <PrimaryNavCollapseButton />
                <ToolbarCollapseButton />
            </>
        ));

        expect(screen.getByRole("button", { name: "Expand/Collapse Nav" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Expand/Collapse Toolbar" })).toBeInTheDocument();
    });
});
