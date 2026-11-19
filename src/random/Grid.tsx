import { Component, onCleanup, createEffect } from "solid-js";

import { MediaViewGrid } from "../_models/MediaView";
import { useRandomServices } from "./hooks/useRandomService";

import ViewGrid from "../_media/ViewGrid";

const Grid: Component = () => {
    const { mediaService, slideshowService, awaitLoaded } = useRandomServices(MediaViewGrid);

    createEffect(
        () => mediaService.isActiveMediaMissing(),
        missing => {
            if (missing) {
                mediaService.navigateToViewIfMediaNotInList();
            }
        }
    );

    onCleanup(() => {
        slideshowService.stop();
    });

    return (
        <ViewGrid
            title="Random"
            mediaService={mediaService}
            slideshowService={slideshowService}
            showBreadcrumbsOnGrid={false}
            showBreadcrumbsOnMedia={true}
            awaitLoaded={awaitLoaded}
            errorTitle="Could not load random media"
        />
    );
};

export default Grid;
