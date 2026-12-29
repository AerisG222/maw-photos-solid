import { plural } from "./Sharing";
import { Uuid } from "./Uuid";

// what somebody with a view only link is told, which is all there is

export interface SharedFile {
    id: Uuid;
    scale: string;
    type: string;
    path: string;
}

export interface SharedMedia {
    id: Uuid;
    type: string;
    files: SharedFile[];
}

export interface SharedCategory {
    name: string;
    // a date with no time - see formatDay
    effectiveDate: string;
    media: SharedMedia[];
}

export const countShared = (media: SharedMedia[]) => {
    const videos = media.filter(m => m.type === "video").length;
    const photos = media.length - videos;

    return [
        ...(photos > 0 ? [plural(photos, "photo")] : []),
        ...(videos > 0 ? [plural(videos, "video")] : [])
    ].join(" and ");
};
