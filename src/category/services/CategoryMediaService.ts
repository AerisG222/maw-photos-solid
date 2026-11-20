import { Accessor } from "solid-js";
import { UseQueryResult } from "@tanstack/solid-query";

import { BaseMediaService } from "../../_media/services/BaseMediaService";
import { GoTo, MediaParams, Redirect } from "../../_media/services/_navigation";
import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";
import { MediaView } from "../../_models/MediaView";
import { IMediaService } from "../../_media/services/IMediaService";
import { bulkEditView, gridView, mapView } from "../_routes";
import { categoryViewLink } from "../_routeTree";

export class CategoryMediaService extends BaseMediaService implements IMediaService {
    constructor(
        goTo: GoTo,
        params: Accessor<MediaParams>,
        view: MediaView,
        // accessors throughout - see the note in FeedMediaService
        protected categoryQuery: () => UseQueryResult<Category | undefined, Error>,
        protected mediaListQuery: () => UseQueryResult<Media[], Error>,
        /*
           The media with the filters applied, for every view that follows them.
           Held here so next, previous and the slideshow walk what is on screen.
           Bulk edit works on the whole category, and leaves this out.
        */
        private filteredMedia?: Accessor<Media[]>
    ) {
        super(goTo, params, view);
    }

    needsFirstMedia = () => !this.params().mediaSlug && this.getMediaList().length > 0;

    firstMediaRedirect = (): Redirect | undefined => {
        const first = this.getMediaList()[0];

        return this.needsFirstMedia() && first ? this.redirectToMedia(first) : undefined;
    };

    // read once and narrowed from that read: calling the accessor twice hands
    // back two separate values, and typescript cannot carry `isSuccess` across
    // them
    getActiveCategory = () => {
        const query = this.categoryQuery();

        return query.isSuccess ? query.data : undefined;
    };

    getMediaList = () => {
        if (this.filteredMedia) {
            return this.filteredMedia();
        }

        const query = this.mediaListQuery();

        return query.isSuccess ? query.data : [];
    };

    // a photo a filter has since hidden, or an address naming one that was never here
    isActiveMediaMissing = () =>
        this.mediaListQuery().isSuccess && !!this.params().mediaSlug && !this.getActiveMedia();

    // back to the listing itself
    missingMediaRedirect = (): Redirect | undefined =>
        this.isActiveMediaMissing()
            ? { link: this.getEntryLinkByView(this.view), options: { replace: true } }
            : undefined;

    // the category is the one the address names, which every category route has
    getEntryLinkByView = (view: MediaView) =>
        categoryViewLink(view, this.params().categoryYear!, this.params().categorySlug!);

    getMediaLinkByView = (view: MediaView, media: Media | undefined) =>
        categoryViewLink(
            view,
            this.params().categoryYear!,
            this.params().categorySlug!,
            media?.slug
        );

    getAvailableViews = () => [gridView, mapView, bulkEditView];

    // this listing *is* a category
    override canDownloadCategory = () => true;
    override canChooseCategoryTeaser = () => true;
}
