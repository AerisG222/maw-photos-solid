import { cleanup, render } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import HistogramCard from "./HistogramCard";

// jsdom draws nothing, so the canvas only has to accept being drawn on
const context = {
    drawImage: vi.fn(),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    closePath: vi.fn()
};

beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
    vi.stubGlobal("createImageBitmap", () =>
        Promise.resolve({ width: 4, height: 4, close: () => undefined })
    );
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

// a video whose frames are shown by the test
const fakeVideo = () => {
    const waiting = new Map<number, (now: number) => void>();
    let last = 0;

    const video = Object.assign(document.createElement("video"), {
        requestVideoFrameCallback: (callback: (now: number) => void) => {
            waiting.set(++last, callback);

            return last;
        },
        cancelVideoFrameCallback: (id: number) => void waiting.delete(id)
    });

    const showFrame = (now: number) => {
        const callbacks = [...waiting.values()];

        waiting.clear();
        callbacks.forEach(callback => callback(now));
    };

    return { video, waiting, showFrame };
};

test("a video is followed once, frame by frame, until another photo is opened", () => {
    const { video, waiting, showFrame } = fakeVideo();
    const [element, setElement] = createSignal<HTMLImageElement | HTMLVideoElement>(video);

    render(() => <HistogramCard mediaElement={element()} />);
    flush();
    expect(waiting.size).toBe(1);

    showFrame(0);
    showFrame(200);
    expect(waiting.size).toBe(1);

    setElement(document.createElement("img"));
    flush();
    expect(waiting.size).toBe(0);
});

test("a video is let go when the card closes", () => {
    const { video, waiting } = fakeVideo();
    const { unmount } = render(() => <HistogramCard mediaElement={video} />);

    flush();
    unmount();
    flush();

    expect(waiting.size).toBe(0);
});
