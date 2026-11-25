import { captureArtifact, expectNoDiagnostics } from "@solidjs/diagnostics";
import { cleanup, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { LinkOptions } from "@tanstack/solid-router";
import { afterEach, describe, expect, test } from "vitest";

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
});
