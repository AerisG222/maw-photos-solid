import { Accessor } from "solid-js";
import { UseQueryResult } from "@tanstack/solid-query";

import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";
import { CategoryMediaService } from "./CategoryMediaService";
import { GpsDetail } from "../../_models/GpsDetail";
import { GpsCoordinate } from "../../_models/GpsCoordinate";
import { MediaWithGps } from "../../_media/models/MediaWithGps";
import { MediaView } from "../../_models/MediaView";
import { IMapsMediaService } from "../../_media/services/IMapsMediaService";
import { GoTo, MediaParams } from "../../_media/services/_navigation";

export class CategoryMapsMediaService extends CategoryMediaService implements IMapsMediaService {
    constructor(
        goTo: GoTo,
        params: Accessor<MediaParams>,
        view: MediaView,
        categoryQuery: () => UseQueryResult<Category | undefined, Error>,
        mediaListQuery: () => UseQueryResult<Media[], Error>,
        protected gpsListQuery: () => UseQueryResult<GpsDetail[], Error>,
        filteredMedia?: Accessor<Media[]>
    ) {
        super(goTo, params, view, categoryQuery, mediaListQuery, filteredMedia);
    }

    // the first photo with a location, or - with none left - leaving the one a filter hid
    override needsFirstMedia = () =>
        !this.getActiveMedia() &&
        (this.mediaWithGps().length > 0 ||
            (this.gpsListQuery().isSuccess && this.isActiveMediaMissing()));

    override firstMediaRedirect = () => {
        if (this.getActiveMedia()) {
            return undefined;
        }

        const first = this.mediaWithGps()[0];

        if (first) {
            return this.redirectToMedia(first.media);
        }

        // nothing left to open, so the photo a filter hid has to go from the address
        return this.gpsListQuery().isSuccess ? this.missingMediaRedirect() : undefined;
    };

    /*
       The photos with a location either side of the active one, in the
       category's order - which are the only ones the map can move to.

       Found by where each sits in the whole category, so they are found from a
       photo without a location too: the map can be opened on one, from the grid
       or a link, and looking it up among the located photos found nothing, so
       next, previous and the slideshow all quietly did nothing. With no photo
       active, both lead to the first.
    */
    private locatedNeighbors = () => {
        const located = this.mediaWithGps();
        const order = new Map(this.getMediaList().map((media, i) => [media.id, i]));
        const active = this.getActiveMedia();
        const activeIndex = active ? order.get(active.id) : undefined;

        if (activeIndex === undefined) {
            return { previous: located[0]?.media, next: located[0]?.media };
        }

        const indexOf = (item: MediaWithGps) => order.get(item.media.id) ?? -1;

        return {
            previous: located.findLast(item => indexOf(item) < activeIndex)?.media,
            next: located.find(item => indexOf(item) > activeIndex)?.media
        };
    };

    override moveNext = () => {
        const next = this.locatedNeighbors().next;

        if (next) {
            this.navigateToMedia(this.view, next);
        }
    };

    override movePrevious = () => {
        const previous = this.locatedNeighbors().previous;

        if (previous) {
            this.navigateToMedia(this.view, previous);
        }
    };

    // the map steps between the photos it can show, so its neighbors are those
    override getNeighbors = () => this.locatedNeighbors();

    override isActiveMediaFirst = () => !this.locatedNeighbors().previous;

    override isActiveMediaLast = () => !this.locatedNeighbors().next;

    isReady = () =>
        this.gpsListQuery().isSuccess &&
        this.mediaListQuery().isSuccess &&
        this.categoryQuery().isSuccess &&
        (!this.params().mediaSlug || !!this.getActiveMedia());

    // read once, so `isSuccess` narrows the data on the same value
    getGpsList = () => {
        const query = this.gpsListQuery();

        return query.isSuccess ? query.data : [];
    };

    preferredGpsLocation = (mediaWithGps: MediaWithGps | undefined): GpsCoordinate | undefined =>
        mediaWithGps?.gps?.override ?? mediaWithGps?.gps?.recorded;

    mediaWithGps = () => {
        if (this.mediaListQuery().isSuccess && this.gpsListQuery().isSuccess) {
            const mediaWithGps: MediaWithGps[] = [];

            /*
               Looked up by id rather than searched for each photo: the search
               read every location once per photo, and each read is a store
               read - a few hundred photos made tens of thousands of them every
               time the map asked, which it does often.
            */
            const gpsById = new Map(this.getGpsList().map(gps => [gps.mediaId, gps]));

            // iterate over the original list to maintain sort order that is consistent w/ other views
            for (const media of this.getMediaList()) {
                const gps = gpsById.get(media.id);

                if (gps) {
                    mediaWithGps.push({
                        media,
                        gps
                    });
                }
            }

            return mediaWithGps;
        }

        return [];
    };

    activeMediaGps = () =>
        this.preferredGpsLocation(
            this.mediaWithGps().find(m => m.media.id === this.getActiveMedia()?.id)
        );
}
