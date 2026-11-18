import { Accessor } from "solid-js";
import { InfiniteData, UseInfiniteQueryResult, UseQueryResult } from "@tanstack/solid-query";

import { BaseMediaService } from "./BaseMediaService";
import { GoTo, MediaParams } from "./_navigation";
import { hasPages } from "../../_components/error/_queryError";
import { Category } from "../../_models/Category";
import { Media } from "../../_models/Media";
import { MediaView } from "../../_models/MediaView";

/*
   A stack of media read a page at a time - the random stack, or a face or
   place feed - over the shared media views. What a page holds is all that
   differs between them; see `pageMedia`.

       Queries arrive as accessors, not as the results themselves. Both forms
       happen to work - a query result is a reactive store, so reading it later
       still tracks - but only one of them survives the query being *replaced*,
       which is what happens when a feed is re-keyed by a new filter or subject.
       Taking accessors throughout means every service reads the query that is
       current at the moment it is asked, and there is one rule rather than two.
*/
export abstract class PagedMediaService<TPage> extends BaseMediaService {
    constructor(
        goTo: GoTo,
        params: Accessor<MediaParams>,
        view: MediaView,
        protected categoryQuery: () => UseQueryResult<Category | undefined, Error>,
        protected mediaListQuery: () => UseInfiniteQueryResult<
            InfiniteData<TPage | undefined>,
            Error
        >
    ) {
        super(goTo, params, view);
    }

    // the media one page carries
    protected abstract pageMedia(page: TPage): Media[];

    isActiveMediaMissing = () => !this.getActiveMedia();

    navigateToViewIfMediaNotInList = () => {
        if (this.isActiveMediaMissing()) {
            this.navigateToMedia(this.view, undefined, { replace: true });
        }
    };

    needsFirstMedia = () => !this.getActiveMedia() && this.getMediaList().length > 0;

    navigateToFirstMediaIfNeeded = () => {
        const first = this.getMediaList()[0];

        if (this.needsFirstMedia() && first) {
            this.navigateToMedia(this.view, first, { replace: true });
        }
    };

    getActiveCategory = () => this.categoryQuery().data;

    getMediaList = () => {
        const query = this.mediaListQuery();

        if (!hasPages(query)) {
            return [];
        }

        const list: Media[] = [];

        for (const page of query.data?.pages ?? []) {
            if (page) {
                list.push(...this.pageMedia(page));
            }
        }

        return list;
    };

    override isRequestingMore = () => this.mediaListQuery().isFetchingNextPage;

    override requestMoreFailed = () => this.mediaListQuery().isFetchNextPageError;

    override requestMore = () => {
        void this.mediaListQuery().fetchNextPage();
    };
}
