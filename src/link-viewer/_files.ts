import { canPlay } from "../_models/utils/PreparationUtils";
import { SharedFile, SharedMedia } from "../_models/SharedCategory";

// the sizes the site makes that keep the shape of the photo, and how wide each can be
const WIDTHS = [
    ["nhd", 640],
    ["hd", 1280],
    ["full-hd", 1920],
    ["qhd", 2560],
    ["4k", 3840],
    ["5k", 5120],
    ["8k", 7680],
    ["full", Infinity]
] as const;

const find = (files: SharedFile[], scales: readonly string[]) =>
    scales.map(scale => files.find(f => f.scale === scale)).find(file => !!file)?.path;

// a video's is a picture from it
export const getThumbnailUrl = ({ type, files }: SharedMedia) =>
    find(
        files.filter(f => f.type === (type === "video" ? "video-poster" : "photo")),
        ["qvg-fill", "qqvg-fill", "qvg", "qqvg"]
    );

// full hd: the largest there are under 1 GB, where in 4k they reach 6
const MAX_VIDEO_WIDTH = 1920;

// the smallest that fills `windowWidth` pixels, or the largest there is
// of a video that does not play yet, its picture
export const getFullUrl = (media: SharedMedia, windowWidth: number) => {
    const { type, files } = media;
    const wantsPoster = type === "video" && !canPlay(media);
    const width = type === "video" ? Math.min(windowWidth, MAX_VIDEO_WIDTH) : windowWidth;
    const enough = WIDTHS.filter(([, w]) => w >= width).map(([scale]) => scale);
    const smaller = WIDTHS.filter(([, w]) => w < width).map(([scale]) => scale);

    return find(
        files.filter(f => (f.type === "video-poster") === wantsPoster),
        [...enough, ...smaller.reverse()]
    );
};
