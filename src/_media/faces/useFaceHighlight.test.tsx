import { cleanup, render } from "@solidjs/testing-library";
import { createRoot, createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test } from "vitest";

import { Media } from "../../_models/Media";
import { Uuid } from "../../_models/Uuid";
import { ApiProvider } from "../../_testing/api";
import { FaceHighlight, useFaceHighlight } from "./useFaceHighlight";

afterEach(cleanup);

const id = (value: string) => value as unknown as Uuid;

// an image that has already loaded, as the open photograph's is when the mode is switched on
const loadedImage = () => {
    const img = document.createElement("img");

    Object.defineProperty(img, "naturalWidth", { value: 400 });
    Object.defineProperty(img, "naturalHeight", { value: 300 });

    return img;
};

const mount = () => {
    const [media, setMedia] = createRoot(() =>
        createSignal<Media>({ id: "photo-1", isFavorite: false } as unknown as Media)
    );
    const image = loadedImage();
    let highlight!: FaceHighlight;

    render(() => (
        <ApiProvider>
            {(() => {
                // switched off, so nothing is fetched - what is under test is the state kept per photo
                highlight = useFaceHighlight(
                    media,
                    () => image,
                    () => false
                );

                return null;
            })()}
        </ApiProvider>
    ));

    flush();

    return { setMedia, highlight: () => highlight };
};

describe("the face highlight", () => {
    test("starts over with each new photo", () => {
        const { setMedia, highlight } = mount();

        highlight().togglePinned(id("person-1"));
        flush();
        expect(highlight().natural()).toEqual({ width: 400, height: 300 });
        expect(highlight().activePersonId()).toBe("person-1");

        setMedia({ id: "photo-2", isFavorite: false } as unknown as Media);
        flush();

        expect(highlight().natural()).toBeUndefined();
        expect(highlight().activePersonId()).toBeUndefined();
    });

    test("keeps its measurements and highlight when the same photo is favorited", () => {
        const { setMedia, highlight } = mount();

        highlight().togglePinned(id("person-1"));
        flush();

        // favoriting swaps in a patched copy of the same photo
        setMedia({ id: "photo-1", isFavorite: true } as unknown as Media);
        flush();

        expect(highlight().natural()).toEqual({ width: 400, height: 300 });
        expect(highlight().activePersonId()).toBe("person-1");
    });
});
