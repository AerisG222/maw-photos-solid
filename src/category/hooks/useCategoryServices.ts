import { createMemo, useContext } from "solid-js";

import { useGoTo, useMediaParams } from "../../_media/services/_navigation";
import { filterMedia } from "../../_models/MediaFilters";
import { useCategoryMediaFilters } from "./useCategoryMediaFilters";
import { useAddressedCategory } from "../../_media/useAddressedCategory";
import { CategoriesContext } from "../../_contexts/api/CategoriesContext";
import { MediaSettingsContext } from "../../_contexts/settings/MediaSettingsContext";
import { SlideshowService } from "../../_media/services/SlideshowService";
import { MediaView } from "../../_models/MediaView";
import { CategoryMediaService } from "../services/CategoryMediaService";
import { awaitQueries } from "../../_contexts/api/_queryHooks";

export const useCategoryServices = (view: MediaView) => {
    const goTo = useGoTo();
    const params = useMediaParams();
    const [mediaSettings] = useContext(MediaSettingsContext);
    const { categoryMediaQuery } = useContext(CategoriesContext);

    const {
        categoriesForYear: categoriesQuery,
        categoryId,
        category: cq
    } = useAddressedCategory(params);
    const mq = categoryMediaQuery(categoryId);
    const { filters } = useCategoryMediaFilters();
    const filteredMedia = createMemo(() => (mq.isSuccess ? filterMedia(mq.data, filters()) : []));
    const mediaService = new CategoryMediaService(
        goTo,
        params,
        view,
        () => cq,
        () => mq,
        filteredMedia
    );

    const slideshowService = new SlideshowService(
        mediaService,
        () => mediaSettings.slideshowSeconds
    );

    /*
       For the grid's QueryBoundary: the year's categories, then the category
       and its media. These run in sequence - the year list yields the id that
       unlocks the other two - and the two are switched off until it does, so a
       slug matching nothing settles on an empty grid rather than a skeleton.
    */
    const awaitLoaded = () => awaitQueries([categoriesQuery, cq, mq]);

    // another category is another answer: its skeleton, not the last one's photos
    const loadKey = () => categoryId();

    return { mediaService, slideshowService, awaitLoaded, loadKey };
};
