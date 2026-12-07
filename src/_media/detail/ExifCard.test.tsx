import { cleanup, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";

import { ApiProvider, answering } from "../../_testing/api";
import ExifCard from "./ExifCard";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

const media = (id: string) => ({ id: id as Uuid }) as unknown as Media;

// the same tags, as two photos from one camera have, with different values
const exif = (iso: number, fNumber: number) => ({
    EXIF: {
        ISO: { val: iso, desc: "ISO" },
        FNumber: { val: fNumber, desc: "F Number" }
    }
});

const answers: Record<string, unknown> = {
    "media/a/metadata": exif(1400, 4),
    "media/b/metadata": exif(1100, 7.1)
};

describe("the EXIF card", () => {
    /*
       Stepping back hands the card's query the very object it showed before,
       from the cache. @solidjs/signals 2.0.5 ignores a nested object a
       projection has already seen, so the card kept the photo just left - which
       is why Solid is held at 2.0.4 (see docs/solid2-migration-plan.md). Any
       per-photo card with nested data is open to it; this is the one it was
       seen on.
    */
    test("shows the photo stepped back to, not the one just left", async () => {
        answering(path => answers[path]);
        const [active, setActive] = createSignal(media("a"));

        render(() => (
            <ApiProvider>
                <ExifCard activeCategory={undefined} activeMedia={active()} />
            </ApiProvider>
        ));

        expect(await screen.findByText("1400")).toBeInTheDocument();

        setActive(media("b"));
        expect(await screen.findByText("1100")).toBeInTheDocument();

        // back to a photo whose details are already in the cache
        setActive(media("a"));
        expect(await screen.findByText("1400")).toBeInTheDocument();
        expect(screen.queryByText("1100")).not.toBeInTheDocument();
    });
});
