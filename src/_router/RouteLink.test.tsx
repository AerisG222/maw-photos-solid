import { captureArtifact, expectDiagnostic, expectNoDiagnostics } from "@solidjs/diagnostics";
import { cleanup, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { Link, LinkOptions } from "@tanstack/solid-router";
import { afterEach, describe, expect, test } from "vitest";

import { expectDiagnostics } from "../_testing/diagnostics";
import RouteLink from "./RouteLink";
import { WithRouter } from "./testing";

afterEach(cleanup);

describe("RouteLink", () => {
    test("follows its destination as it changes, without a diagnostic", async () => {
        const [link, setLink] = createSignal<LinkOptions>({ to: "/about" } as LinkOptions);

        const { artifact } = await captureArtifact(
            () => {
                render(() => (
                    <WithRouter>
                        <RouteLink link={link()} class="flex" title="go">
                            go
                        </RouteLink>
                    </WithRouter>
                ));
            },
            { scenario: "route-link", attribution: false }
        );

        expectNoDiagnostics(artifact);

        const anchor = screen.getByTitle("go");

        expect(anchor.getAttribute("href")).toBe("/about");
        expect(anchor.classList.contains("flex")).toBe(true);

        setLink({ to: "/people" } as LinkOptions);
        flush();

        expect(anchor.getAttribute("href")).toBe("/people");
    });

    /*
       Why RouteLink exists. When this starts failing, the router reads a spread
       destination where it tracks, and RouteLink can go back to being `Link`.
    */
    test("is still needed: the router warns on a spread destination", async () => {
        expectDiagnostics("STRICT_READ_UNTRACKED");

        const link = { to: "/about" } as LinkOptions;
        const holder = { link };

        const { artifact } = await captureArtifact(
            () => {
                render(() => (
                    <WithRouter>
                        <Link {...holder.link}>go</Link>
                    </WithRouter>
                ));
            },
            { attribution: false }
        );

        expectDiagnostic(artifact, "STRICT_READ_UNTRACKED");
    });
});
