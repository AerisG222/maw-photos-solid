import { Component, For, Show, createMemo } from "solid-js";

import { usePlaceCategories } from "../../_contexts/api/places";
import { suspending } from "../../_contexts/api/_queryHooks";
import { getMediaTeaserUrl } from "../../_models/utils/MediaUtils";
import { getThumbnailSize, ThumbnailSizeSmall } from "../../_models/ThumbnailSize";
import { Category } from "../../_models/Category";
import { Uuid } from "../../_models/Uuid";

import SkeletonGrid from "../../_components/loading/SkeletonGrid";
import EmptyState from "../../_components/state/EmptyState";
import LoadMore from "../../_components/listing/LoadMore";
import QueryBoundary from "../../_components/state/QueryBoundary";

interface Props {
    placeId: Uuid | undefined;
    favoritesOnly: boolean;
    onSelect: (category: Category) => void;
}

/*
   The categories holding media taken at a place - the other way into the same
   photographs.

   Remembering the outing is usually faster than paging a country's whole feed,
   which is the problem this solves: "the cover for Thailand is in that trip"
   takes two clicks, where scrolling for it takes hundreds.
*/
const PlaceCoverCategories: Component<Props> = props => {
    const placeId = () => props.placeId;
    const favoritesOnly = () => props.favoritesOnly;
    /*
       Read under the boundary below: the first page waits there, and a failure
       with nothing to show is the boundary's. A later page that fails leaves
       the pages already here, with LoadMore offering to try again.
    */
    const categories = suspending(usePlaceCategories(placeId, favoritesOnly));

    // lazy, so it is first worked out where it is first read - under the boundary
    const items = createMemo(() => categories.data.pages.flatMap(page => page?.results ?? []), {
        lazy: true
    });

    const size = () => getThumbnailSize(ThumbnailSizeSmall);

    return (
        // no place is no query - it never runs, and reading it would wait for good
        <Show when={placeId()}>
            <QueryBoundary
                errorTitle="Could not load the categories at this place"
                skeleton={<SkeletonGrid count={12} />}
                // another place, or only its favorites, is another answer
                on={`${placeId()}:${favoritesOnly()}`}
            >
                <Show
                    when={items().length > 0}
                    fallback={
                        <EmptyState
                            icon="icon-[ic--round-collections]"
                            title={
                                props.favoritesOnly
                                    ? "No favorites here yet"
                                    : "Nothing here belongs to a category you can see"
                            }
                            detail={
                                props.favoritesOnly
                                    ? "None of the categories here has been favorited."
                                    : undefined
                            }
                        />
                    }
                >
                    <div class="listing-flow">
                        <For each={items()}>
                            {category => (
                                <button
                                    class="flex flex-col border-1 border-secondary/20 rounded-sm overflow-hidden
                                        cursor-pointer hover:border-primary hover:text-primary"
                                    style={{ width: `${size().width}px` }}
                                    title={`${category.name} (${category.year})`}
                                    onClick={() => props.onSelect(category)}
                                >
                                    <img
                                        src={getMediaTeaserUrl(category.teaser)}
                                        /* the name is printed under it */
                                        alt=""
                                        class="block w-full object-cover"
                                        style={{ height: `${size().height}px` }}
                                        loading="lazy"
                                    />

                                    <span class="w-full truncate px-1 text-xs">
                                        {category.name}
                                    </span>
                                    <span class="w-full truncate px-1 text-xs text-muted">
                                        {category.year}
                                    </span>
                                </button>
                            )}
                        </For>
                    </div>

                    <LoadMore
                        hasMore={categories.hasNextPage}
                        isLoading={categories.isFetchingNextPage}
                        failed={categories.isFetchNextPageError}
                        onLoad={() => void categories.fetchNextPage()}
                    />
                </Show>
            </QueryBoundary>
        </Show>
    );
};

export default PlaceCoverCategories;
