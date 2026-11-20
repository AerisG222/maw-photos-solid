import { UseQueryResult } from "@tanstack/solid-query";
import { describe, expect, test, vi } from "vitest";

import { CategoryMediaService } from "../../category/services/CategoryMediaService";
import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";
import { MediaViewGrid } from "../../_models/MediaView";

const succeeded = <T>(data: T) =>
    (() => ({ isSuccess: true, data })) as () => UseQueryResult<T, Error>;

/*
   An empty list - nothing loaded yet, or a filter that leaves nothing - is at
   both ends of itself. These used to guard against a missing list, which an
   empty array is not, and then read its first item: a slideshow running when
   its feed emptied threw, every tick.
*/
describe("an empty list of media", () => {
    const build = () => {
        const goTo = vi.fn();
        const service = new CategoryMediaService(
            goTo,
            () => ({ categoryYear: "2007", categorySlug: "a-category" }),
            MediaViewGrid,
            succeeded<Category | undefined>(undefined),
            succeeded<Media[]>([])
        );

        return { service, goTo };
    };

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
        expect(service.firstMediaRedirect()).toBeUndefined();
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

    const build = (mediaSlug?: string) => {
        const goTo = vi.fn();
        const service = new CategoryMediaService(
            goTo,
            () => ({ categoryYear: "2007", categorySlug: "a-category", mediaSlug }),
            MediaViewGrid,
            succeeded<Category | undefined>(undefined),
            succeeded<Media[]>(media)
        );

        return { service, goTo };
    };

    test("needs its first photo only when the address names none", () => {
        expect(build().service.firstMediaRedirect()?.link).toMatchObject({
            params: { mediaSlug: "one" }
        });
        expect(build("one").service.firstMediaRedirect()).toBeUndefined();
    });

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

    const build = (mediaSlug?: string) => {
        const goTo = vi.fn();
        const service = new CategoryMediaService(
            goTo,
            () => ({ categoryYear: "2007", categorySlug: "a-category", mediaSlug }),
            MediaViewGrid,
            succeeded<Category | undefined>(undefined),
            succeeded<Media[]>(media)
        );

        return { service, goTo };
    };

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
