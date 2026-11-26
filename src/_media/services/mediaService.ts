import { Accessor, createMemo } from "solid-js";
import { InfiniteData, UseInfiniteQueryResult } from "@tanstack/solid-query";
import { LinkOptions } from "@tanstack/solid-router";

import { GoTo, MediaParams, Redirect } from "./_navigation";
import { IMediaService } from "./IMediaService";
import { hasPages } from "../../_components/error/_queryError";
import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";
import { MediaView } from "../../_models/MediaView";
import { MediaViewRoute } from "../../_models/MediaViewRoute";

export interface MediaServiceOptions {
    goTo: GoTo;
    params: Accessor<MediaParams>;
    view: MediaView;
    // the media in the order every view walks them
    list: Accessor<Media[]>;
    category: Accessor<Category | undefined>;
    entryLink: (view: MediaView) => LinkOptions;
    mediaLink: (view: MediaView, media: Media | undefined) => LinkOptions;
    availableViews: MediaViewRoute[];
}

// a photo's place in an address - its category's year and slug, then its own
const addressOf = (year: number, categorySlug: string, slug: string) =>
    `${year}/${categorySlug}/${slug}`;

/*
   What every media listing shares - the open photo, its neighbors, moving
   between them - over whatever list a listing supplies. Each is a memo, worked
   out once per change to the list or the address however many readers ask: a
   toolbar, the prefetch, the slideshow and the grid all ask on every step.

   A listing spreads this and adds or replaces what it does differently - see
   the category and feed services.
*/
export const createMediaService = (options: MediaServiceOptions) => {
    const { goTo, params, view, list } = options;

    // where each photo sits, by the address that names it - the first, should two share one
    const indexByAddress = createMemo(() => {
        const index = new Map<string, number>();

        list().forEach((media, i) => {
            const address = addressOf(media.categoryYear, media.categorySlug, media.slug);

            if (!index.has(address)) {
                index.set(address, i);
            }
        });

        return index;
    });

    const activeIndex = createMemo(() => {
        const { categoryYear, categorySlug, mediaSlug } = params();

        return categoryYear && categorySlug && mediaSlug
            ? indexByAddress().get(addressOf(parseInt(categoryYear, 10), categorySlug, mediaSlug))
            : undefined;
    });

    const activeMedia = createMemo(() => {
        const index = activeIndex();

        return index === undefined ? undefined : list()[index];
    });

    const neighbors = createMemo((): { previous?: Media; next?: Media } => {
        const index = activeIndex();
        const media = list();

        return index === undefined ? {} : { previous: media[index - 1], next: media[index + 1] };
    });

    /*
       Stepping from one photo to another replaces the entry instead of adding
       one, so Back leaves the photos rather than walking back through each of
       them - a slideshow used to leave one entry per slide. Opening a photo, or
       closing it, is still a step of its own.

       `replace` is for the views that pick a photo by themselves - the map
       selecting its first - which is not somewhere the user went.
    */
    const navigateToMedia = (
        to: MediaView,
        media: Media | undefined,
        navigation?: { replace?: boolean }
    ) => {
        const stepping = !!media && !!params().mediaSlug;

        goTo(
            options.mediaLink(to, media),
            stepping || navigation?.replace ? { replace: true, state: true } : undefined
        );
    };

    // with nothing open, either way leads to the first photo
    const moveTo = (step: "previous" | "next") => {
        const media = activeMedia() ? neighbors()[step] : list()[0];

        if (media) {
            navigateToMedia(view, media);
        }
    };

    return {
        getMediaList: list,
        getActiveCategory: options.category,
        getActiveMedia: activeMedia,
        getActiveIndex: activeIndex,
        getNeighbors: neighbors,
        getAvailableViews: () => options.availableViews,
        getEntryLinkByView: options.entryLink,
        getMediaLinkByView: options.mediaLink,
        navigateToMedia,
        moveNext: () => moveTo("next"),
        movePrevious: () => moveTo("previous"),
        /*
           An empty list - not loaded yet, or a filter that leaves nothing - is
           at both ends at once: a slideshow running when its feed emptied once
           threw, reading the first item of nothing.
        */
        isActiveMediaFirst: () => list().length === 0 || activeIndex() === 0,
        isActiveMediaLast: () => list().length === 0 || activeIndex() === list().length - 1,
        // as navigateToMedia moves with `replace`, keeping the entry's state
        redirectToMedia: (media: Media | undefined): Redirect => ({
            link: options.mediaLink(view, media),
            options: { replace: true, state: true }
        }),
        redirect: ({ link, options: navigation }: Redirect) => goTo(link, navigation),
        missingMediaRedirect: (): Redirect | undefined => undefined,
        canRequestMore: () => false,
        isRequestingMore: () => false,
        requestMoreFailed: () => false,
        requestMore: () => {
            /* nothing more to ask for */
        },
        // only a category listing can answer for a whole category - see IMediaService
        canDownloadCategory: () => false,
        canChooseCategoryTeaser: () => false
    };
};

/*
   A stack of media read a page at a time - the random stack, or a face or
   place feed. What a page holds is all that differs between them.

   The query arrives as an accessor: a feed is re-keyed by a new filter or
   subject, which replaces the query, and an accessor reads whichever is current.
*/
export const createPagedMediaService = <TPage>(
    options: Omit<MediaServiceOptions, "list">,
    query: Accessor<UseInfiniteQueryResult<InfiniteData<TPage | undefined>, Error>>,
    pageMedia: (page: TPage) => Media[],
    // the random stack never runs out; a feed does when the API says so
    canRequestMore: () => boolean = () => query().hasNextPage
) => {
    const list = createMemo(() => {
        const current = query();

        return hasPages(current)
            ? (current.data?.pages ?? []).flatMap(page => (page ? pageMedia(page) : []))
            : [];
    });

    const service = createMediaService({ ...options, list });

    return {
        ...service,
        /*
           An address naming a photo that is not here drops it. With none
           named that is where the address already is, which goTo leaves be.
        */
        missingMediaRedirect: () =>
            service.getActiveMedia() ? undefined : service.redirectToMedia(undefined),
        canRequestMore,
        isRequestingMore: () => query().isFetchingNextPage,
        requestMoreFailed: () => query().isFetchNextPageError,
        requestMore: () => void query().fetchNextPage()
    } satisfies IMediaService;
};
