import { createMemo, useContext } from "solid-js";

import { useGoTo, useMediaParams } from "../../_media/services/_navigation";
import { filterMedia } from "../../_models/MediaFilters";
import { useCategoryMediaFilters } from "./useCategoryMediaFilters";
import { useAddressedCategory } from "../../_media/useAddressedCategory";
import { CategoriesContext } from "../../_contexts/api/CategoriesContext";
import { MediaSettingsContext } from "../../_contexts/settings/MediaSettingsContext";
import { SlideshowService } from "../../_media/services/SlideshowService";
import { MediaView, MediaViewBulkEdit } from "../../_models/MediaView";
import { CategoryMapsMediaService } from "../services/CategoryMapsMediaService";
import { findQueryError, refetchQueries } from "../../_components/error/_queryError";
import { awaitQueries } from "../../_contexts/api/_queryHooks";

export const useCategoryMapServices = (view: MediaView) => {
    const goTo = useGoTo();
    const params = useMediaParams();
    const [mediaSettings] = useContext(MediaSettingsContext);
    const { categoryMediaQuery, categoryMediaGpsQuery } = useContext(CategoriesContext);

    const {
        categoriesForYear: categoriesQuery,
        categoryId,
        category: cq
    } = useAddressedCategory(params);
    const mq = categoryMediaQuery(categoryId);
    const gpsList = categoryMediaGpsQuery(categoryId);
    const { filters } = useCategoryMediaFilters();
    const filteredMedia = createMemo(() => (mq.isSuccess ? filterMedia(mq.data, filters()) : []));
    const mediaService = new CategoryMapsMediaService(
        goTo,
        params,
        view,
        () => cq,
        () => mq,
        () => gpsList,
        // bulk edit works on the whole category, whatever the listing is narrowed to
        view === MediaViewBulkEdit ? undefined : filteredMedia
    );

    /*
       The map had no slideshow, alone among the media views - not by decision,
       just because nobody had come back to it. Watching it step between markers
       is the best thing this view does.
    */
    const slideshowService = new SlideshowService(
        mediaService,
        () => mediaSettings.slideshowSeconds
    );

    /*
       The map answers loading and failure over its own element, which has to
       stay mounted - see ViewMap - so it keeps these. Bulk edit waits under a
       QueryBoundary instead, on the same queries.
    */
    const loadError = () => findQueryError([categoriesQuery, cq, mq, gpsList]);
    const retryLoad = () => refetchQueries([categoriesQuery, cq, mq, gpsList]);

    // sequential queries - see the note in useCategoryServices
    const isLoading = () =>
        categoriesQuery.isLoading ||
        (categoriesQuery.isSuccess &&
            !!categoryId() &&
            (cq.isPending || mq.isPending || gpsList.isPending));

    const awaitLoaded = () => awaitQueries([categoriesQuery, cq, mq, gpsList]);
    const loadKey = () => categoryId();

    return {
        mediaService,
        slideshowService,
        isLoading,
        loadError,
        retryLoad,
        awaitLoaded,
        loadKey
    };
};
