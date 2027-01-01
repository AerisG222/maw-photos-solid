import { afterEach, expect, test, vi } from "vitest";

import { Uuid } from "../Uuid";
import { Prepared, askAgainIn, canPlay, isComplete, isReady } from "./PreparationUtils";

afterEach(() => vi.useRealTimers());

const media = (type: string, ...files: string[]): Prepared => ({
    type,
    files: files.map(f => ({ type: f.split("/")[0]!, scale: f.split("/")[1]! }))
});

test("a photo is ready with the first size to look at, and complete with the last", () => {
    const small = media("photo", "photo/qqvg-fill", "photo/nhd");
    const viewed = media("photo", "photo/nhd", "photo/full-hd");
    const whole = media("photo", "photo/nhd", "photo/full");

    expect([small, viewed, whole].map(isReady)).toEqual([false, true, true]);
    expect([small, viewed, whole].map(isComplete)).toEqual([false, false, true]);
    expect(canPlay(whole)).toBe(false);
});

test("a video is ready once it plays, whatever posters it has", () => {
    const poster = media("video", "video-poster/nhd", "video-poster/full");
    const plays = media("video", "video-poster/nhd", "video/nhd");

    expect([poster, plays].map(canPlay)).toEqual([false, true]);
    expect([poster, plays].map(isReady)).toEqual([false, true]);
    expect([poster, plays].map(isComplete)).toEqual([false, false]);
});

test("asks again soon about what is new, and seldom about what is old", () => {
    vi.useFakeTimers({ now: new Date("2027-01-01T12:00:00Z") });

    const made = (secondsAgo: number) => {
        const hex = (Date.now() - secondsAgo * 1000).toString(16).padStart(12, "0");

        return `${hex.slice(0, 8)}-${hex.slice(8)}-7000-8000-000000000000` as Uuid;
    };

    expect(askAgainIn([])).toBe(false);
    expect(askAgainIn([made(1)])).toBe(5_000);
    expect(askAgainIn([made(600)])).toBe(60_000);
    expect(askAgainIn([made(86_400)])).toBe(300_000);
    // by the newest of them
    expect(askAgainIn([made(86_400), made(600)])).toBe(60_000);
    expect(askAgainIn(["not one" as Uuid])).toBe(300_000);
});
