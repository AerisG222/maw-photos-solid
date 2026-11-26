import { createRoot } from "solid-js";
import { InfiniteData, UseInfiniteQueryResult, UseQueryResult } from "@tanstack/solid-query";
import { describe, expect, test, vi } from "vitest";

import { createCategoryMediaService } from "../../category/services/categoryMediaService";
import { createPagedMediaService } from "./mediaService";
import { MediaParams } from "./_navigation";
import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";
import { MediaViewGrid } from "../../_models/MediaView";

const succeeded = <T>(data: T) => ({ isSuccess: true, data }) as UseQueryResult<T, Error>;

// the memos a service is made of want an owner
const category = (media: Media[], params: MediaParams) => {
    const goTo = vi.fn();
    const service = createRoot(() =>
        createCategoryMediaService({
            goTo,
            params: () => params,
            view: MediaViewGrid,
            category: succeeded<Category | undefined>(undefined),
            media: succeeded(media)
        })
    );

    return { service, goTo };
};

/*
   An empty list - nothing loaded yet, or a filter that leaves nothing - is at
   both ends of itself. These used to guard against a missing list, which an
   empty array is not, and then read its first item: a slideshow running when
   its feed emptied threw, every tick.
*/
describe("an empty list of media", () => {
    const build = () => category([], { categoryYear: "2007", categorySlug: "a-category" });

    test("is both first and last, rather than throwing", () => {
        const { service } = build();

        expect(service.isActiveMediaFirst()).toBe(true);
        expect(service.isActiveMediaLast()).toBe(true);
    });

    test("has nowhere to move to", () => {
        const { service, goTo } = build();

        service.moveNext();
        service.movePrevious();

        expect(goTo).not.toHaveBeenCalled();
    });
});

/*
   The moves the listing screens' effects ask for before they navigate - asked
   apart from the navigation so the asking can be tracked and the navigating
   cannot.
*/
describe("whether a category listing has to move", () => {
    const media = [
        { id: "one", slug: "one", categoryYear: 2007, categorySlug: "a-category" } as Media
    ];

    const build = (mediaSlug?: string) =>
        category(media, { categoryYear: "2007", categorySlug: "a-category", mediaSlug });

    test("finds an address naming a photo it does not have", () => {
        const { service, goTo } = build("gone");

        const to = service.missingMediaRedirect();

        expect(to?.options).toEqual({ replace: true });

        service.redirect(to!);
        expect(goTo).toHaveBeenCalledExactlyOnceWith(to!.link, { replace: true });
    });

    test("is not missing the photo it has, nor one never asked for", () => {
        const { service, goTo } = build("one");

        expect(service.missingMediaRedirect()).toBeUndefined();
        expect(build().service.missingMediaRedirect()).toBeUndefined();
        expect(goTo).not.toHaveBeenCalled();
    });
});

/*
   Stepping between photos replaces the history entry, keeping its state, so
   Back leaves the photos instead of walking back through each one. Opening the
   first photo from the listing is still a step of its own.
*/
describe("moving between media", () => {
    const media = ["one", "two"].map(
        slug => ({ id: slug, slug, categoryYear: 2007, categorySlug: "a-category" }) as Media
    );

    const build = (mediaSlug?: string) =>
        category(media, { categoryYear: "2007", categorySlug: "a-category", mediaSlug });

    test("replaces the entry when a photo is already open", () => {
        const { service, goTo } = build("one");

        service.moveNext();

        expect(goTo).toHaveBeenCalledWith(expect.anything(), { replace: true, state: true });
    });

    test("adds an entry when opening the first photo from the listing", () => {
        const { service, goTo } = build();

        service.moveNext();

        expect(goTo).toHaveBeenCalledWith(expect.anything(), undefined);
    });
});

const media = (slug: string) =>
    ({ id: slug, slug, categoryYear: 2019, categorySlug: "a-trip" }) as unknown as Media;

const pages = <T>(isSuccess: boolean, ...loaded: (T | undefined)[]) =>
    ({ isSuccess, data: { pages: loaded } }) as unknown as UseInfiniteQueryResult<
        InfiniteData<T | undefined>,
        Error
    >;

const paged = <T>(
    query: ReturnType<typeof pages<T>>,
    pageMedia: (page: T) => Media[],
    params: MediaParams = {}
) => {
    const goTo = vi.fn();
    const service = createRoot(() =>
        createPagedMediaService(
            {
                goTo,
                params: () => params,
                view: MediaViewGrid,
                category: () => undefined,
                entryLink: () => ({ to: "/random" }),
                mediaLink: (_view, item) => ({ to: "/random", params: { mediaSlug: item?.slug } }),
                availableViews: []
            },
            () => query,
            pageMedia
        )
    );

    return { service, goTo };
};

describe("a paged stack of media", () => {
    test("is every loaded page in order, skipping a page that has not arrived", () => {
        const { service } = paged(
            pages(true, [media("a"), media("b")], undefined, [media("c")]),
            (page: Media[]) => page
        );

        expect(service.getMediaList().map(m => m.slug)).toEqual(["a", "b", "c"]);
    });

    test("is empty until the first page has", () => {
        expect(paged(pages<Media[]>(false), page => page).service.getMediaList()).toEqual([]);
    });

    // a feed's page is a search result, not a bare list
    test("reads each page the way its feed carries it", () => {
        const { service } = paged(
            pages(true, { results: [media("a")] }),
            (page: { results: Media[] }) => page.results
        );

        expect(service.getMediaList().map(m => m.slug)).toEqual(["a"]);
    });

    test("steps to the next photo, replacing the entry", () => {
        const { service, goTo } = paged(
            pages(true, [media("a"), media("b")]),
            (page: Media[]) => page,
            { categoryYear: "2019", categorySlug: "a-trip", mediaSlug: "a" }
        );

        expect(service.getActiveIndex()).toBe(0);
        expect(service.getNeighbors().next?.slug).toBe("b");

        service.moveNext();

        expect(goTo).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ params: { mediaSlug: "b" } }),
            { replace: true, state: true }
        );
    });

    test("drops a photo the address names that is not here", () => {
        const { service } = paged(pages(true, [media("a")]), (page: Media[]) => page, {
            categoryYear: "2019",
            categorySlug: "a-trip",
            mediaSlug: "gone"
        });

        expect(service.missingMediaRedirect()?.link).toMatchObject({
            params: { mediaSlug: undefined }
        });
    });
});
