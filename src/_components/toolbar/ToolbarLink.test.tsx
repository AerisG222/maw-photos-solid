import { WithRouter } from "../../_router/testing";
import { cleanup, render, screen } from "@solidjs/testing-library";
import { createRoot, createSignal, flush } from "solid-js";
import { LinkOptions } from "@tanstack/solid-router";
import { afterEach, describe, expect, test } from "vitest";

import { AppSettingsProvider } from "../../_contexts/settings/AppSettingsContext";
import { ShortcutProvider } from "../../_contexts/ShortcutContext";
import ToolbarLink from "./ToolbarLink";

afterEach(() => {
    cleanup();
    localStorage.clear();
});

const route = { name: "Grid", icon: "icon-[ic--round-apps]" };

const mount = (link: () => LinkOptions, active?: () => boolean | undefined) =>
    render(() => (
        <WithRouter>
            <AppSettingsProvider>
                <ShortcutProvider>
                    <ToolbarLink link={link()} route={route} active={active?.()} />
                </ShortcutProvider>
            </AppSettingsProvider>
        </WithRouter>
    ));

const anchor = () => screen.getByRole("link", { name: "Grid" });

/*
   The destination is a plain `merge` over the `link` prop. That once reported
   an untracked read on every link, which the deleted `followLink` helper
   worked around; on Solid 2.0.4 and router 2 rc.12 it is quiet, and the
   diagnostics net fails these tests if that comes back.
*/
describe("ToolbarLink", () => {
    test("follows its destination as the prop changes", () => {
        const [link, setLink] = createRoot(() =>
            createSignal<LinkOptions>({ to: "/about" } as LinkOptions)
        );

        mount(link);
        expect(anchor().getAttribute("href")).toBe("/about");

        setLink({ to: "/people" } as LinkOptions);
        flush();

        expect(anchor().getAttribute("href")).toBe("/people");
    });

    // the forced highlight is read through getters in the options the router is given
    test("a forced `active` decides the highlight, whatever the url says", () => {
        const [active, setActive] = createRoot(() => createSignal<boolean | undefined>(false));

        // the address the test router stands on, so the router would light it
        mount(() => ({ to: "/" }) as LinkOptions, active);
        expect(anchor().classList.contains("bg-primary")).toBe(false);

        setActive(true);
        flush();

        expect(anchor().classList.contains("bg-primary")).toBe(true);
    });
});
