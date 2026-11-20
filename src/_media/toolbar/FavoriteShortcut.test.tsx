import { useContext } from "solid-js";
import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";

import { Media } from "../../_models/Media";
import { MediaTypePhoto } from "../../_models/MediaType";
import { Uuid } from "../../_models/Uuid";
import {
    ShortcutProvider,
    ShortcutContext,
    type ShortcutContextValue
} from "../../_contexts/ShortcutContext";
import { ApiProvider, answering } from "../../_testing/api";
import FavoriteShortcut from "./FavoriteShortcut";

// what was sent to the API, as `METHOD path body`
const sent: string[] = [];

const answerFavorites = () =>
    answering((path, init) => {
        sent.push(`${init?.method} ${path} ${init?.body as string}`);

        return null;
    });

/*
   Favoriting was the one action with no keyboard route at all - which is a
   strange gap for the one action with no other home, since the heart on a tile
   is the only way to do it. §7 asked for `h` and could not have it; deleting the
   badge toggle freed it, which was the unnoticed other half of that argument.
*/
const id = (value: string) => value as unknown as Uuid;

const media = (isFavorite: boolean): Media => ({
    id: id("media-1"),
    slug: "a-photo",
    categoryId: id("cat-1"),
    categoryYear: 2019,
    categorySlug: "a-category",
    type: MediaTypePhoto,
    isFavorite,
    files: []
});

const mount = (activeMedia: Media | undefined) => {
    let shortcuts!: ShortcutContextValue;

    const Probe = () => {
        shortcuts = useContext(ShortcutContext);

        return <></>;
    };

    answerFavorites();

    render(() => (
        <ApiProvider>
            <ShortcutProvider>
                <FavoriteShortcut activeMedia={activeMedia} />
                <Probe />
            </ShortcutProvider>
        </ApiProvider>
    ));

    return () => shortcuts[0].shortcuts.flatMap(s => s.shortcut);
};

const press = (key: string) =>
    window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    sent.length = 0;
});

describe("the favorite key", () => {
    test("is registered while a photograph is open", () => {
        const keys = mount(media(false));

        expect(keys()).toContain("h");
    });

    /*
       Nothing is selected on a listing - the roving cursor that would once have
       given a "focused tile" is gone - so a key acting there would be acting on
       something the reader cannot see chosen.
    */
    test("and not while a listing is merely being browsed", () => {
        const keys = mount(undefined);

        expect(keys()).not.toContain("h");
    });

    test("marks an unmarked photograph", async () => {
        mount(media(false));
        press("h");

        await vi.waitFor(() =>
            expect(sent).toEqual(['PUT media/media-1/favorite {"isFavorite":true}'])
        );
    });

    test("and unmarks a marked one", async () => {
        mount(media(true));
        press("h");

        await vi.waitFor(() =>
            expect(sent).toEqual(['PUT media/media-1/favorite {"isFavorite":false}'])
        );
    });

    test("it draws nothing", () => {
        const { container } = render(() => (
            <ApiProvider>
                <ShortcutProvider>
                    <FavoriteShortcut activeMedia={media(false)} />
                </ShortcutProvider>
            </ApiProvider>
        ));

        expect(container.textContent).toBe("");
    });
});
