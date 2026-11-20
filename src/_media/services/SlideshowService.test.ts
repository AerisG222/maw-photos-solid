import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { INavigable } from "./INavigable";
import { SlideshowService } from "./SlideshowService";

const navigable = (last = false) =>
    ({
        isActiveMediaLast: () => last,
        moveNext: vi.fn()
    }) as unknown as INavigable & { moveNext: ReturnType<typeof vi.fn> };

describe("the slideshow", () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        new SlideshowService(navigable(), () => 1).stop();
        vi.useRealTimers();
    });

    test("steps forward once per interval while playing", () => {
        const nav = navigable();
        const slideshow = new SlideshowService(nav, () => 2);

        slideshow.start();
        vi.advanceTimersByTime(4000);

        flush();
        expect(slideshow.isPlaying()).toBe(true);
        expect(nav.moveNext).toHaveBeenCalledTimes(2);
    });

    // with the timer held in a signal, Solid 2 would have read the old one back
    test("started twice in a row, it still runs one timer", () => {
        const nav = navigable();
        const slideshow = new SlideshowService(nav, () => 1);

        slideshow.start();
        slideshow.start();
        vi.advanceTimersByTime(1000);

        flush();
        expect(nav.moveNext).toHaveBeenCalledTimes(1);
    });

    test("started and stopped in a row, nothing is left running", () => {
        const nav = navigable();
        const slideshow = new SlideshowService(nav, () => 1);

        slideshow.start();
        slideshow.stop();
        vi.advanceTimersByTime(3000);

        flush();
        expect(slideshow.isPlaying()).toBe(false);
        expect(nav.moveNext).not.toHaveBeenCalled();
    });

    test("toggled twice in a row, it ends where it started", () => {
        const nav = navigable();
        const slideshow = new SlideshowService(nav, () => 1);

        slideshow.toggle();
        slideshow.toggle();
        vi.advanceTimersByTime(3000);

        flush();
        expect(slideshow.isPlaying()).toBe(false);
        expect(nav.moveNext).not.toHaveBeenCalled();
    });

    // the service is made once per page, and the setting can change while it is open
    test("takes the duration in the settings at the moment it starts", () => {
        const nav = navigable();
        let seconds = 1;
        const slideshow = new SlideshowService(nav, () => seconds);

        seconds = 3;
        slideshow.start();
        vi.advanceTimersByTime(2000);
        expect(nav.moveNext).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1000);
        expect(nav.moveNext).toHaveBeenCalledTimes(1);
    });

    test("stops by itself at the last item", () => {
        const slideshow = new SlideshowService(navigable(true), () => 1);

        slideshow.start();
        vi.advanceTimersByTime(1000);

        flush();
        expect(slideshow.isPlaying()).toBe(false);
    });
});
