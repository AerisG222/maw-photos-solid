import { cleanup, render, screen } from "@solidjs/testing-library";
import { afterEach, expect, test } from "vitest";

import { Media } from "../_models/Media";
import { getMainMediaUrl } from "../_models/utils/MediaUtils";
import { Scale } from "../_models/Scale";
import { id } from "../_testing/access";
import PreparingNote from "./PreparingNote";

afterEach(cleanup);

const media = (type: string, ...files: string[]) =>
    ({
        type,
        files: files.map(f => ({ type: f.split("/")[0], scale: f.split("/")[1], path: f }))
    }) as unknown as Media;

const scales = ["qhd", "full-hd", "nhd", "qvg"].map((code): Scale => ({
    id: id(code),
    code,
    width: 1,
    height: 1,
    fillsDimensions: false
}));

test("what is not ready is shown as well as can be, and says so", () => {
    const photo = media("photo", "photo/qqvg-fill", "photo/qvg", "photo/nhd");
    const video = media("video", "video-poster/qvg", "video-poster/full-hd");

    expect(getMainMediaUrl(photo, scales)).toBe("photo/nhd");
    expect(getMainMediaUrl(video, scales)).toBe("video-poster/full-hd");

    render(() => (
        <>
            <PreparingNote media={photo} />
            <PreparingNote media={video} />
        </>
    ));

    expect(screen.getAllByRole("status").map(s => s.textContent)).toEqual([
        "Larger sizes of this photo are still being prepared",
        "This video is still being prepared, and can not be played yet"
    ]);
});

test("a video plays as soon as it can, rather than show a larger poster", () => {
    const video = media("video", "video-poster/full-hd", "video/nhd");

    expect(getMainMediaUrl(video, scales)).toBe("video/nhd");

    render(() => <PreparingNote media={video} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
});
