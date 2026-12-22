import { Component, Show, createSignal } from "solid-js";
import ListingSurface from "../../_components/listing/ListingSurface";

import { useCategoryFavorite } from "../../_contexts/api/categories";
import { EAGER_THRESHOLD } from "../../_models/utils/Constants";
import { placeLink } from "../../places/_routes";
import { usePlaceChain } from "../../places/usePlaceChain";
import { useFeedCategories } from "./useFeedCategories";
import { feedCategoriesLink } from "./_routes";
import { useGoTo } from "../services/_navigation";
import { feedLabelArea } from "./useFeedPreferences";

import { useCategoryRowHeight } from "../../_components/categories/useCategoryRowHeight";
import CategoryCard from "../../_components/categories/CategoryCard";
import EmptyClanMessage from "./EmptyClanMessage";
import QueryBoundary from "../../_components/state/QueryBoundary";
import EmptyState from "../../_components/state/EmptyState";
import Layout from "../../_components/layout/Layout";
import PlaceChain from "../../places/components/PlaceChain";
import SkeletonGrid from "../../_components/loading/SkeletonGrid";
import ToolbarCategories from "./ToolbarCategories";
import { favoriteSetter } from "../../_models/utils/FavoriteUtils";
import FeedFilterMenu from "./FeedFilterMenu";
import LoadMore from "../../_components/listing/LoadMore";
import {
    PlaceAdminDialogs,
    PlaceAdminMenu,
    PlaceAdminTool
} from "../../places/components/PlaceAdminTools";

/*
   The categories a person or clan turns up in, or the ones holding media taken at
   a place.

   Paged like the media listing, so it grows on request rather than loading a
   lifetime of categories at once.
*/
const Categories: Component = () => {
    const feed = useFeedCategories();
    const setIsFavoriteMutation = useCategoryFavorite();
    const chain = usePlaceChain(feed.placeId);
    const rowHeight = useCategoryRowHeight(() => feedLabelArea(feed.subject()));
    const goTo = useGoTo();
    // an admin's correction open for this place - see PlaceAdminTools
    const [adminTool, setAdminTool] = createSignal<PlaceAdminTool>();

    const setIsFavorite = favoriteSetter(setIsFavoriteMutation);

    const filterMenu = () => (
        <FeedFilterMenu
            favoritesOnly={feed.favoritesOnly()}
            mediaType={feed.mediaType()}
            setFavoritesOnly={feed.setFavoritesOnly}
            setMediaType={feed.setMediaType}
            clearFilters={feed.clearFilters}
        />
    );

    return (
        <Layout
            // see the note in the media listing: a place names itself in its chain
            title={feed.isPlace() ? undefined : feed.subjectName()}
            pageTitle={feed.subjectName()}
            titleActions={filterMenu()}
            header={
                <Show when={feed.isPlace()}>
                    <div class="flex flex-wrap items-center justify-between gap-x-6">
                        <PlaceChain
                            links={chain()}
                            link={id => placeLink(id)}
                            // a leaf place has no page of its own: its corrections are here
                            actions={
                                <PlaceAdminMenu
                                    placement="chain"
                                    shortcuts
                                    place={feed.place.data}
                                    open={setAdminTool}
                                />
                            }
                        />
                        {filterMenu()}
                    </div>
                </Show>
            }
            toolbar={
                <ToolbarCategories
                    subject={feed.subject()}
                    favoritesOnly={feed.favoritesOnly()}
                    mediaType={feed.mediaType()}
                />
            }
        >
            {/* checked ahead of everything else: an empty clan answers 404 too */}
            <Show
                when={!feed.subjectIsEmpty()}
                fallback={<EmptyClanMessage name={feed.subjectName()} />}
            >
                <QueryBoundary
                    errorTitle={`Could not load categories for this ${feed.subjectKindName()}`}
                    skeleton={<SkeletonGrid />}
                    on={feed.answers()}
                >
                    <Show
                        when={feed.categories().length > 0}
                        fallback={
                            <EmptyState
                                icon="icon-[ic--round-collections]"
                                title={
                                    feed.mediaType()
                                        ? "No categories match these filters"
                                        : feed.favoritesOnly()
                                          ? "No favorites here yet"
                                          : "There is nothing to show here"
                                }
                                detail={
                                    feed.favoritesOnly() && !feed.mediaType()
                                        ? `None of the categories ${feed.categoryScope()} have been marked as a favorite.`
                                        : undefined
                                }
                                actionLabel={
                                    feed.favoritesOnly() || feed.mediaType()
                                        ? "Clear filters"
                                        : undefined
                                }
                                onAction={feed.clearFilters}
                            />
                        }
                    >
                        <ListingSurface
                            animate
                            class="mb-4"
                            estimatedRowHeight={rowHeight()}
                            items={feed.categories()}
                        >
                            {(category, index) => (
                                <CategoryCard
                                    area={feedLabelArea(feed.subject())}
                                    category={category}
                                    eager={index <= EAGER_THRESHOLD}
                                    setIsFavorite={setIsFavorite}
                                />
                            )}
                        </ListingSurface>

                        <LoadMore
                            hasMore={feed.query().hasNextPage}
                            isLoading={feed.query().isFetchingNextPage}
                            failed={feed.query().isFetchNextPageError}
                            onLoad={() => void feed.query().fetchNextPage()}
                        />
                    </Show>
                </QueryBoundary>
            </Show>

            {/* merged away, this place is gone - its categories are now the survivor's */}
            <Show when={feed.isPlace()}>
                <PlaceAdminDialogs
                    place={feed.place.data}
                    tool={adminTool()}
                    onClose={() => setAdminTool(undefined)}
                    onMerged={(survivor, removed) => {
                        if (removed.id === feed.placeId()) {
                            goTo(
                                feedCategoriesLink(
                                    { kind: "place", id: survivor.id },
                                    feed.favoritesOnly(),
                                    feed.mediaType()
                                ),
                                { replace: true }
                            );
                        }
                    }}
                />
            </Show>
        </Layout>
    );
};

export default Categories;
