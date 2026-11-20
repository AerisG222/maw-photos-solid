import { useContext } from "solid-js";
import { LabelArea, ListingSettingsContext } from "../../_contexts/settings/ListingSettingsContext";
import { ThumbnailSizeDefault, getThumbnailSize } from "../../_models/ThumbnailSize";
import { categoryRowHeight } from "../listing/_rows";

const THUMBNAIL_HEIGHT = getThumbnailSize(ThumbnailSizeDefault).height;

// how tall a row of CategoryCards is, which follows whether their labels are shown
// the area as an accessor where it follows the route - a feed's depends on its subject
export const useCategoryRowHeight = (
    area: LabelArea | (() => LabelArea),
    options?: { hideYear?: boolean }
) => {
    const [listing] = useContext(ListingSettingsContext);
    const labelArea = typeof area === "function" ? area : () => area;

    return () =>
        categoryRowHeight(THUMBNAIL_HEIGHT, listing.labels[labelArea()], !options?.hideYear);
};
