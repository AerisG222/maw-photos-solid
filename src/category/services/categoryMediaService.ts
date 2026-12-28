import { Accessor, createMemo } from "solid-js";
import { UseQueryResult } from "@tanstack/solid-query";

import { createMediaService } from "../../_media/services/mediaService";
import { IMediaService } from "../../_media/services/IMediaService";
import { IMapsMediaService } from "../../_media/services/IMapsMediaService";
import { GoTo, MediaParams, Redirect } from "../../_media/services/_navigation";
import { MediaWithGps } from "../../_media/models/MediaWithGps";
import { Category } from "../../_models/Category";
import { GpsDetail } from "../../_models/GpsDetail";
import { Media } from "../../_models/Media";
import { MediaView } from "../../_models/MediaView";
import { bulkEditView, gridView, mapView } from "../_routes";
import { categoryViewLink } from "../_routeTree";

export interface CategoryMediaServiceOptions {
    goTo: GoTo;
    params: Accessor<MediaParams>;
    view: MediaView;
    category: UseQueryResult<Category | undefined, Error>;
    media: UseQueryResult<Media[], Error>;
    /*
       The media with the filters applied, for every view that follows them, so
       next, previous and the slideshow walk what is on screen. Bulk edit works
       on the whole category, and leaves this out.
    */
    filteredMedia?: Accessor<Media[]>;
}

export const createCategoryMediaService = (options: CategoryMediaServiceOptions) => {
    const { params, view, category, media } = options;

    // the category is the one the address names, which every category route has
    const mediaLink = (to: MediaView, item: Media | undefined) =>
        categoryViewLink(to, params().categoryYear!, params().categorySlug!, item?.slug);

    const service = createMediaService({
        ...options,
        list: options.filteredMedia ?? (() => (media.isSuccess ? media.data : [])),
        category: () => (category.isSuccess ? category.data : undefined),
        entryLink: to => mediaLink(to, undefined),
        mediaLink,
        availableViews: [gridView, mapView, bulkEditView]
    });

    // a photo a filter has since hidden, or an address naming one that was never here
    const isActiveMediaMissing = () =>
        media.isSuccess && !!params().mediaSlug && !service.getActiveMedia();

    const isEmpty = () => media.isSuccess && media.data.length === 0;

    return {
        ...service,
        // back to the listing itself
        missingMediaRedirect: (): Redirect | undefined =>
            isActiveMediaMissing()
                ? { link: service.getEntryLinkByView(view), options: { replace: true } }
                : undefined,
        // with nothing in it, there is nothing to put on a map either
        getAvailableViews: () => (isEmpty() ? [gridView] : service.getAvailableViews()),
        // this listing *is* a category
        canDownloadCategory: () => !isEmpty(),
        isCategoryFeed: () => true,
        // no photos at all, whatever is filtered
        isEmpty
    } satisfies IMediaService & { isEmpty: () => boolean };
};

/*
   The category on a map, which shows - and so steps between - only the photos
   with a location.
*/
export const createCategoryMapsMediaService = (
    options: CategoryMediaServiceOptions & { gps: UseQueryResult<GpsDetail[], Error> }
) => {
    const { params, category, media, gps } = options;
    const service = createCategoryMediaService(options);

    // looked up by id: searching the locations for each photo read every one per photo
    const gpsById = createMemo(
        () =>
            new Map(
                media.isSuccess && gps.isSuccess ? gps.data.map(item => [item.mediaId, item]) : []
            )
    );

    // in the list's own order, so the map walks them as every other view does
    const mediaWithGps = createMemo(() =>
        service.getMediaList().flatMap((item): MediaWithGps[] => {
            const location = gpsById().get(item.id);

            return location ? [{ media: item, gps: location }] : [];
        })
    );

    /*
       The photos with a location either side of the active one, in the
       category's order. Found from where the active photo sits in the whole
       list, so they are found from a photo without a location too: the map can
       be opened on one, from the grid or a link. With no photo active, both
       lead to the first.
    */
    const neighbors = createMemo((): { previous?: Media; next?: Media } => {
        const list = service.getMediaList();
        const index = service.getActiveIndex();
        const located = gpsById();
        const isLocated = (item: Media) => located.has(item.id);

        if (index === undefined) {
            const first = mediaWithGps()[0]?.media;

            return { previous: first, next: first };
        }

        return {
            previous: list.findLast((item, i) => i < index && isLocated(item)),
            next: list.find((item, i) => i > index && isLocated(item))
        };
    });

    const moveTo = (item: Media | undefined) => {
        if (item) {
            service.navigateToMedia(options.view, item);
        }
    };

    return {
        ...service,
        getNeighbors: neighbors,
        moveNext: () => moveTo(neighbors().next),
        movePrevious: () => moveTo(neighbors().previous),
        isActiveMediaFirst: () => !neighbors().previous,
        isActiveMediaLast: () => !neighbors().next,

        // the first photo with a location, or - with none left - leaving the one a filter hid
        firstMediaRedirect: (): Redirect | undefined => {
            if (service.getActiveMedia()) {
                return undefined;
            }

            const first = mediaWithGps()[0];

            if (first) {
                return service.redirectToMedia(first.media);
            }

            return gps.isSuccess ? service.missingMediaRedirect() : undefined;
        },

        isReady: () =>
            gps.isSuccess &&
            media.isSuccess &&
            category.isSuccess &&
            (!params().mediaSlug || !!service.getActiveMedia()),

        mediaWithGps,

        activeMediaGps: () => {
            const active = service.getActiveMedia();
            const location = active && gpsById().get(active.id);

            return location?.override ?? location?.recorded;
        },

        preferredGpsLocation: (item: MediaWithGps | undefined) =>
            item?.gps?.override ?? item?.gps?.recorded
    } satisfies IMapsMediaService;
};
