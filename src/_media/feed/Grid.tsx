import { Component, onSettled, Show, createEffect, createSignal } from "solid-js";

import { MediaViewGrid } from "../../_models/MediaView";
import { placeLink } from "../../places/_routes";
import { usePlaceChain } from "../../places/usePlaceChain";
import { useFeedServices } from "./useFeedServices";
import { feedLink } from "./_routes";
import { useGoTo } from "../services/_navigation";

import EmptyClanMessage from "./EmptyClanMessage";
import EmptyState from "../../_components/state/EmptyState";
import PlaceChain from "../../places/components/PlaceChain";
import ToolbarFilters from "./ToolbarFilters";
import ToolbarListing, { LISTING_NAV_COUNT } from "./ToolbarListing";
import ViewGrid from "../ViewGrid";
import FeedFilterMenu from "./FeedFilterMenu";
import {
    PlaceAdminDialogs,
    PlaceAdminMenu,
    PlaceAdminTool
} from "../../places/components/PlaceAdminTools";

const Grid: Component = () => {
    const {
        mediaService,
        slideshowService,
        subject,
        subjectName,
        mediaScope,
        subjectIsEmpty,
        subjectKindName,
        isPlace,
        placeId,
        place,
        favoritesOnly,
        mediaType,
        isShuffled,
        setFavoritesOnly,
        setMediaType,
        clearFilters,
        setShuffled,
        isLoading,
        awaitLoaded,
        loadKey
    } = useFeedServices(MediaViewGrid);
    const chain = usePlaceChain(placeId);
    const goTo = useGoTo();
    // an admin's correction open for this place - see PlaceAdminTools
    const [adminTool, setAdminTool] = createSignal<PlaceAdminTool>();

    /*
       Held until the first page has landed. Deciding earlier would rewrite a
       deep link to a specific photo before there was any list to find it in.
    */
    createEffect(
        () => (isLoading() ? undefined : mediaService.missingMediaRedirect()),
        to => {
            if (to) {
                mediaService.redirect(to);
            }
        }
    );

    // stopping writes the playing signal: a write, so from onSettled's cleanup
    onSettled(() => () => slideshowService.stop());

    const filterMenu = () => (
        <FeedFilterMenu
            favoritesOnly={favoritesOnly()}
            mediaType={mediaType()}
            setFavoritesOnly={setFavoritesOnly}
            setMediaType={setMediaType}
            clearFilters={clearFilters}
        />
    );

    // the empty check comes ahead of everything else: an empty clan answers 404 too
    return (
        <Show when={!subjectIsEmpty()} fallback={<EmptyClanMessage name={subjectName()} />}>
            <ViewGrid
                mediaService={mediaService}
                slideshowService={slideshowService}
                /*
                       A place names itself in its chain, so a title above it
                       would say the same thing twice. A person or a clan has no
                       chain and keeps the title.
                    */
                title={isPlace() ? undefined : subjectName()}
                pageTitle={subjectName()}
                titleActions={filterMenu()}
                header={
                    <Show when={isPlace()}>
                        <div class="flex flex-wrap items-center justify-between gap-x-6">
                            <PlaceChain
                                links={chain()}
                                link={id => placeLink(id)}
                                // a leaf place has no page of its own: its corrections are here
                                actions={
                                    <PlaceAdminMenu
                                        placement="chain"
                                        shortcuts
                                        place={place.data}
                                        open={setAdminTool}
                                    />
                                }
                            />
                            {filterMenu()}
                        </div>
                    </Show>
                }
                toolbarLeadingNavCount={LISTING_NAV_COUNT}
                toolbarLeading={
                    <ToolbarListing
                        subject={subject()}
                        showingCategories={false}
                        favoritesOnly={favoritesOnly()}
                        mediaType={mediaType()}
                    />
                }
                toolbarExtras={
                    <ToolbarFilters isShuffled={isShuffled()} setShuffled={setShuffled} />
                }
                emptyState={
                    <EmptyState
                        icon="icon-[ic--round-photo-library]"
                        title={
                            mediaType()
                                ? "No media matches these filters"
                                : favoritesOnly()
                                  ? "No favorites here yet"
                                  : "There is nothing to show here"
                        }
                        detail={
                            favoritesOnly() && !mediaType()
                                ? `None of the media ${mediaScope()} has been marked as a favorite.`
                                : undefined
                        }
                        actionLabel={favoritesOnly() || mediaType() ? "Clear filters" : undefined}
                        onAction={clearFilters}
                    />
                }
                showBreadcrumbsOnGrid={false}
                showBreadcrumbsOnMedia={true}
                awaitLoaded={awaitLoaded}
                loadKey={loadKey()}
                errorTitle={`Could not load media for this ${subjectKindName()}`}
            />

            {/* merged away, this place is gone - its photos are now the survivor's */}
            <Show when={isPlace()}>
                <PlaceAdminDialogs
                    place={place.data}
                    tool={adminTool()}
                    onClose={() => setAdminTool(undefined)}
                    onMerged={(survivor, removed) => {
                        if (removed.id === placeId()) {
                            goTo(feedLink({ kind: "place", id: survivor.id }), { replace: true });
                        }
                    }}
                />
            </Show>
        </Show>
    );
};

export default Grid;
