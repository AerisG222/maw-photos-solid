import { createRoot } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { UseQueryResult } from "@tanstack/solid-query";

import { Category } from "../../_models/Category";
import { GpsDetail } from "../../_models/GpsDetail";
import { Media } from "../../_models/Media";
import { MediaViewGrid, MediaViewMap } from "../../_models/MediaView";
import { Uuid } from "../../_models/Uuid";
import { createCategoryMapsMediaService, createCategoryMediaService } from "./categoryMediaService";

const id = (value: string) => value as unknown as Uuid;

const category = { id: id("cat"), year: 2007, slug: "hong-kong" } as Category;

const media = (slug: string) =>
    ({
        id: id(slug),
        slug,
        categoryId: id("cat"),
        categoryYear: 2007,
        categorySlug: "hong-kong"
    }) as Media;

const located = (slug: string): GpsDetail => ({
    mediaId: id(slug),
    recorded: { latitude: 22.3, longitude: 114.2 },
    override: undefined
});

const succeeded = <T>(data: T) => ({ isSuccess: true, data }) as UseQueryResult<T, Error>;

// a b c d e, of which only a, c and e have a location
const build = (mediaSlug?: string) => {
    const navigate = vi.fn();
    // the memos a service is made of want an owner
    const service = createRoot(() =>
        createCategoryMapsMediaService({
            goTo: navigate,
            params: () => ({ categoryYear: "2007", categorySlug: "hong-kong", mediaSlug }),
            view: MediaViewMap,
            category: succeeded<Category | undefined>(category),
            media: succeeded(["a", "b", "c", "d", "e"].map(media)),
            gps: succeeded(["a", "c", "e"].map(located))
        })
    );

    // the photo the typed link it navigated by is open on
    const movedTo = () =>
        (navigate.mock.calls[0]?.[0] as { params?: { mediaSlug?: string } } | undefined)?.params
            ?.mediaSlug;

    return { service, navigate, movedTo };
};

describe("a category on the map", () => {
    it("moves between the photos with a location", () => {
        const next = build("c");
        next.service.moveNext();
        expect(next.movedTo()).toBe("e");

        const previous = build("c");
        previous.service.movePrevious();
        expect(previous.movedTo()).toBe("a");
    });

    // the map opened on a photo without a location used to be stuck there
    it("moves on from a photo without a location", () => {
        const next = build("b");
        next.service.moveNext();
        expect(next.movedTo()).toBe("c");

        const previous = build("d");
        previous.service.movePrevious();
        expect(previous.movedTo()).toBe("c");
    });

    // index 0 was taken for "nothing there"
    it("moves back to the first photo", () => {
        const { service, movedTo } = build("c");

        service.movePrevious();

        expect(movedTo()).toBe("a");
    });

    it("knows the ends among the photos with a location", () => {
        expect(build("a").service.isActiveMediaFirst()).toBe(true);
        expect(build("b").service.isActiveMediaFirst()).toBe(false);
        expect(build("e").service.isActiveMediaLast()).toBe(true);
        expect(build("d").service.isActiveMediaLast()).toBe(false);
    });

    it("goes nowhere past the ends", () => {
        const { service, navigate } = build("e");

        service.moveNext();

        expect(navigate).not.toHaveBeenCalled();
    });

    it("starts at the first photo with a location when none is open", () => {
        const { service, movedTo } = build(undefined);

        service.moveNext();

        expect(movedTo()).toBe("a");
    });

    it("lists the located photos in the category's order, with the open one's location", () => {
        const { service } = build("c");

        expect(service.mediaWithGps().map(x => x.media.slug)).toEqual(["a", "c", "e"]);
        expect(service.activeMediaGps()).toEqual({ latitude: 22.3, longitude: 114.2 });
        expect(build("b").service.activeMediaGps()).toBeUndefined();
    });
});

// what hides the toolbar and the filters: with every photo filtered out, both are the way back
describe("a category with nothing to show", () => {
    const listing = (media: UseQueryResult<Media[], Error>) =>
        createRoot(() =>
            createCategoryMediaService({
                goTo: vi.fn(),
                params: () => ({ categoryYear: "2007", categorySlug: "hong-kong" }),
                view: MediaViewGrid,
                category: succeeded<Category | undefined>(category),
                media,
                filteredMedia: () => []
            })
        );

    it("is empty only when it has no photos", () => {
        expect(listing(succeeded<Media[]>([])).isEmpty()).toBe(true);
        expect(listing(succeeded([media("a")])).isEmpty()).toBe(false);
    });

    it("is not said to be until that is known", () => {
        const loading = { isSuccess: false } as UseQueryResult<Media[], Error>;

        expect(listing(loading).isEmpty()).toBe(false);
    });
});
