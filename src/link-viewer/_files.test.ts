import { expect, test } from "vitest";

import { SharedMedia } from "../_models/SharedCategory";
import { id } from "../_testing/access";
import { getFullUrl, getThumbnailUrl } from "./_files";

const media = (type: string, ...files: [scale: string, type: string][]): SharedMedia => ({
    id: id("m"),
    type,
    files: files.map(([scale, fileType]) => ({
        id: id(scale + fileType),
        scale,
        type: fileType,
        path: `${fileType}/${scale}`
    }))
});

const photo = media("photo", ["qvg-fill", "photo"], ["nhd", "photo"], ["full-hd", "photo"]);

test("the smallest that fills the window, or the largest there is", () => {
    expect(getFullUrl(photo, 600)).toBe("photo/nhd");
    expect(getFullUrl(photo, 641)).toBe("photo/full-hd");
    expect(getFullUrl(photo, 5000)).toBe("photo/full-hd");
    expect(getFullUrl(media("photo", ["qvg-fill", "photo"]), 600)).toBeUndefined();
});

test("a video plays itself, and is listed by its poster", () => {
    const video = media(
        "video",
        ["qvg-fill", "video-poster"],
        ["nhd", "video-poster"],
        ["nhd", "video"]
    );

    expect(getThumbnailUrl(photo)).toBe("photo/qvg-fill");
    expect(getThumbnailUrl(video)).toBe("video-poster/qvg-fill");
    expect(getFullUrl(video, 600)).toBe("video/nhd");
});

test("a video that does not play yet is shown by its poster", () => {
    const video = media("video", ["qvg-fill", "video-poster"], ["nhd", "video-poster"]);

    expect(getFullUrl(video, 1920)).toBe("video-poster/nhd");
});

test("a video is never sent larger than full hd, unless there is nothing else", () => {
    const large = ["4k", "video"] as [string, string];

    expect(getFullUrl(media("video", ["nhd", "video"], ["full-hd", "video"], large), 3840)).toBe(
        "video/full-hd"
    );
    expect(getFullUrl(media("video", large), 3840)).toBe("video/4k");
    expect(getFullUrl(media("photo", ["full-hd", "photo"], ["4k", "photo"]), 3840)).toBe(
        "photo/4k"
    );
});
