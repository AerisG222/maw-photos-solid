import { describe, expect, it } from "vitest";
import type { LinkOptions } from "@tanstack/solid-router";

import { followLink } from "./followLink";

describe("followLink", () => {
    it("reads the destination from the link each time, so a changed prop is followed", () => {
        let link = { to: "/categories" } as LinkOptions;
        const options = followLink(() => link, { class: "flex" });

        expect(options.to).toBe("/categories");

        link = { to: "/people", search: { q: "x" } } as unknown as LinkOptions;

        expect(options.to).toBe("/people");
        expect(options.search).toEqual({ q: "x" });
    });

    it("carries a built address as well as a route", () => {
        const options = followLink(() => ({ href: "/places/place-1" }) as LinkOptions, {});

        expect(options.href).toBe("/places/place-1");
    });

    it("has a fixed key set, so listing it reads nothing", () => {
        let reads = 0;
        const options = followLink(
            () => {
                reads++;
                return { to: "/" } as LinkOptions;
            },
            { class: "flex" }
        );

        expect(Object.keys(options)).toEqual(
            expect.arrayContaining(["class", "to", "params", "search"])
        );
        expect(reads).toBe(0);
    });

    it("keeps a getter in the rest a getter", () => {
        let active = "on";
        const options = followLink(() => ({ to: "/" }) as LinkOptions, {
            get activeProps() {
                return { class: active };
            }
        });

        active = "off";

        expect(options.activeProps).toEqual({ class: "off" });
    });
});
