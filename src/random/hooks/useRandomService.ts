import { useContext } from "solid-js";
import { useGoTo, useMediaParams } from "../../_media/services/_navigation";

import { MediaContext } from "../../_contexts/api/MediaContext";
import { MediaSettingsContext } from "../../_contexts/settings/MediaSettingsContext";
import { SlideshowService } from "../../_media/services/SlideshowService";
import { MediaView } from "../../_models/MediaView";
import { RandomMediaService } from "../services/RandomMediaService";
import { awaitQueries } from "../../_contexts/api/_queryHooks";
import { MEDIA_PAGE_SIZE } from "../../_models/utils/Constants";
import { useAddressedCategory } from "../../_media/useAddressedCategory";

export const useRandomServices = (view: MediaView) => {
    const goTo = useGoTo();
    const params = useMediaParams();
    const [mediaSettings] = useContext(MediaSettingsContext);
    const { randomMediaQuery } = useContext(MediaContext);
    const mq = randomMediaQuery(MEDIA_PAGE_SIZE);

    // assigned just below - the service reads it only once there is something to show
    // eslint-disable-next-line prefer-const -- assigned after the service it is handed to
    let cq!: ReturnType<typeof useAddressedCategory>["category"];

    const mediaService = new RandomMediaService(
        goTo,
        params,
        view,
        () => cq,
        () => mq
    );

    // the open photo's category, from the address until the photo itself has loaded - see useAddressedCategory
    cq = useAddressedCategory(params, () => mediaService.getActiveMedia()?.categoryId).category;
    const slideshowService = new SlideshowService(
        mediaService,
        () => mediaSettings.slideshowSeconds
    );

    /*
       For the grid's QueryBoundary. Only the media feed holds the screen: the
       category lookup follows the active media, and a missing category is not
       fatal here. Later pages arrive while there is already a grid to look at,
       so they never bring the skeleton back.
    */
    const awaitLoaded = () => awaitQueries([mq]);

    return { mediaService, slideshowService, awaitLoaded };
};
