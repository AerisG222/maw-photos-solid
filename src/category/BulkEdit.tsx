import { Component } from "solid-js";

import { MediaViewBulkEdit } from "../_models/MediaView";
import { useCategoryMapServices } from "./hooks/useCategoryMapServices";

import ViewBulkEdit from "../_media/ViewBulkEdit";

const BulkEdit: Component = () => {
    const { mediaService, awaitLoaded, loadKey } = useCategoryMapServices(MediaViewBulkEdit);

    return (
        <ViewBulkEdit mediaService={mediaService} awaitLoaded={awaitLoaded} loadKey={loadKey()} />
    );
};

export default BulkEdit;
