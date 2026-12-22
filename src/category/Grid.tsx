import { Component, onSettled, Show, createEffect } from "solid-js";

import { useCategoryServices } from "./hooks/useCategoryServices";
import { useCategoryMediaFilters } from "./hooks/useCategoryMediaFilters";
import { MediaViewGrid } from "../_models/MediaView";
import { categoryPageTitle } from "../_components/categories/_pageTitle";

import CategoryFilterMenu from "./components/CategoryFilterMenu";
import EmptyState from "../_components/state/EmptyState";
import ViewGrid from "../_media/ViewGrid";

const Grid: Component = () => {
    const { mediaService, slideshowService, awaitLoaded, loadKey } =
        useCategoryServices(MediaViewGrid);
    const { activeCount, clear } = useCategoryMediaFilters();

    // a photo a filter has just hidden closes rather than leaving an address to nothing
    createEffect(
        () => mediaService.missingMediaRedirect(),
        to => {
            if (to) {
                mediaService.redirect(to);
            }
        }
    );

    // stopping writes the playing signal: a write, so from onSettled's cleanup
    onSettled(() => () => slideshowService.stop());

    return (
        <ViewGrid
            mediaService={mediaService}
            slideshowService={slideshowService}
            pageTitle={categoryPageTitle(mediaService.getActiveCategory())}
            showBreadcrumbsOnGrid={true}
            showBreadcrumbsOnMedia={false}
            titleActions={<CategoryFilterMenu />}
            emptyState={
                <Show when={activeCount() > 0}>
                    <EmptyState
                        icon="icon-[ic--round-search-off]"
                        title="No media matches these filters"
                        actionLabel="Clear filters"
                        onAction={clear}
                    />
                </Show>
            }
            awaitLoaded={awaitLoaded}
            loadKey={loadKey()}
            errorTitle="Could not load this category"
        />
    );
};

export default Grid;
