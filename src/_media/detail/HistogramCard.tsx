import { Component, createSignal, createEffect } from "solid-js";

// The histogram only needs the color *distribution*, not native resolution, so
// downsample the source into a small canvas before reading pixels back. This
// keeps `getImageData` + the per-pixel loop cheap even for large photos/video.
const SAMPLE_MAX_DIM = 256;

// Recompute the video histogram a few times per second rather than on every
// displayed frame; per-frame full-frame processing pegs the main thread.
const VIDEO_SAMPLE_INTERVAL_MS = 100;

interface Histogram {
    r: number[];
    g: number[];
    b: number[];
    lum: number[];
}

interface Props {
    mediaElement?: HTMLImageElement | HTMLVideoElement;
}

const HistogramCard: Component<Props> = props => {
    const _rgb = "rgb";
    const _r = "r";
    const _g = "g";
    const _b = "b";
    const _lum = "lum";

    const [channel, setChannel] = createSignal(_rgb);
    const [histogram, setHistogram] = createSignal<Histogram>({
        r: [],
        g: [],
        b: [],
        lum: []
    });

    let histogramCanvas!: HTMLCanvasElement;
    const tempCanvas = document.createElement("canvas");
    const tempCtx = tempCanvas.getContext("2d", {
        willReadFrequently: true
    })!;

    const renderHistogram = (histogram: Histogram, channel: string) => {
        if (histogram) {
            const maxCount = getMaxCount(channel, histogram);

            drawHistogram(channel, histogram, maxCount);
        } else {
            console.log("histogram null");
        }
    };

    const updateHistogramFromImage = (img: HTMLImageElement | ImageBitmap): void => {
        const naturalWidth = "naturalWidth" in img ? img.naturalWidth : 0;
        const naturalHeight = "naturalHeight" in img ? img.naturalHeight : 0;
        const srcWidth = naturalWidth ? naturalWidth : img.width;
        const srcHeight = naturalHeight ? naturalHeight : img.height;

        if (!srcWidth || !srcHeight) {
            return;
        }

        // scale the longest side down to SAMPLE_MAX_DIM (never up), keeping aspect
        const scale = Math.min(1, SAMPLE_MAX_DIM / Math.max(srcWidth, srcHeight));
        const width = Math.max(1, Math.round(srcWidth * scale));
        const height = Math.max(1, Math.round(srcHeight * scale));

        tempCanvas.width = width;
        tempCanvas.height = height;

        tempCtx.drawImage(img, 0, 0, width, height);

        const data = tempCtx.getImageData(0, 0, width, height).data;

        setHistogram(calcHistogram(data));
    };

    /*
       Follows one image or video, and returns what stops it. Each holds its own
       element: read from the props as it ran, a video's loop outlived the video
       and went on to ask the next photo for frames it does not have.
    */
    const followImage = (img: HTMLImageElement) => {
        let stopped = false;

        const read = () => {
            if (!stopped) {
                updateHistogramFromImage(img);
            }
        };

        // decoded first, off the main thread - refused if the photo changes meanwhile, which loads again
        const onLoad = () => void img.decode().then(read, () => undefined);

        img.addEventListener("load", onLoad);

        // already loaded, it will not say so again
        if (img.complete) {
            read();
        }

        return () => {
            stopped = true;
            img.removeEventListener("load", onLoad);
        };
    };

    const followVideo = (video: HTMLVideoElement) => {
        let stopped = false;
        let lastSampleTime = -Infinity;
        let request: number;

        const sample = async () => {
            try {
                const bitmap = await createImageBitmap(video);

                if (!stopped) {
                    updateHistogramFromImage(bitmap);
                }

                bitmap.close();
            } catch {
                // nothing to read from this frame - the next one is asked for all the same
            }
        };

        /*
           Every frame shown, though only a few a second are read. Asked for
           after the last one too: none comes while the video is paused or over,
           and the wait picks up again when it is played or moved.
        */
        const onFrame = (now: DOMHighResTimeStamp) => {
            if (now - lastSampleTime >= VIDEO_SAMPLE_INTERVAL_MS) {
                lastSampleTime = now;
                void sample();
            }

            request = video.requestVideoFrameCallback(onFrame);
        };

        request = video.requestVideoFrameCallback(onFrame);

        // the frame already on screen, which is not shown again until the video moves
        if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
            void sample();
        }

        return () => {
            stopped = true;
            video.cancelVideoFrameCallback(request);
        };
    };

    // the tallest bar among the channels being drawn, so they share one scale
    const getMaxCount = (channel: string, histogram: Histogram): number => {
        let maxCount = 0;

        const consider = (counts: number[]) => {
            for (const count of counts) {
                maxCount = Math.max(maxCount, count);
            }
        };

        if (includeR(channel)) {
            consider(histogram.r);
        }

        if (includeG(channel)) {
            consider(histogram.g);
        }

        if (includeB(channel)) {
            consider(histogram.b);
        }

        if (channel === "lum") {
            consider(histogram.lum);
        }

        return maxCount;
    };

    const includeR = (channel: string): boolean => channel === _rgb || channel === _r;
    const includeG = (channel: string): boolean => channel === _rgb || channel === _g;
    const includeB = (channel: string): boolean => channel === _rgb || channel === _b;

    const getLuma = (r: number, g: number, b: number): number => {
        // https://stackoverflow.com/questions/596216/formula-to-determine-brightness-of-rgb-color
        const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;

        return Math.round(luma);
    };

    // inspiration:
    //   http://mihai.sucan.ro/coding/svg-or-canvas/histogram.html
    //   https://thmsdnnr.com/projects/2018/03/09/draw-photo-histograms-d3-canvas.html
    const calcHistogram = (data: Uint8ClampedArray): Histogram => {
        const r = new Array<number>(256).fill(0);
        const g = new Array<number>(256).fill(0);
        const b = new Array<number>(256).fill(0);
        const lum = new Array<number>(256).fill(0);

        const count = (counts: number[], value: number) => {
            counts[value] = (counts[value] ?? 0) + 1;
        };

        // 4 because each pixel is stored as 4 consecutive elements: R G B A
        for (let i = 0; i + 2 < data.length; i += 4) {
            const red = data[i] ?? 0;
            const green = data[i + 1] ?? 0;
            const blue = data[i + 2] ?? 0;

            count(r, red);
            count(g, green);
            count(b, blue);
            count(lum, getLuma(red, green, blue));
        }

        return { r, g, b, lum };
    };

    const drawHistogram = (channel: string, histogram: Histogram, maxCount: number): void => {
        const ctx = histogramCanvas.getContext("2d")!;

        ctx.clearRect(0, 0, histogramCanvas.width, histogramCanvas.height);

        ctx.globalCompositeOperation = "lighter";

        if (includeR(channel)) {
            drawHistogramChannel(ctx, "#f00", maxCount, histogram.r);
        }

        if (includeG(channel)) {
            drawHistogramChannel(ctx, "#0f0", maxCount, histogram.g);
        }

        if (includeB(channel)) {
            drawHistogramChannel(ctx, "#00f", maxCount, histogram.b);
        }

        if (channel === "lum") {
            drawHistogramChannel(ctx, "#777", maxCount, histogram.lum);
        }

        ctx.globalCompositeOperation = "source-over";
    };

    const drawHistogramChannel = (
        ctx: CanvasRenderingContext2D,
        color: string,
        maxCount: number,
        vals: number[]
    ): void => {
        ctx.fillStyle = color;

        ctx.beginPath();
        ctx.moveTo(0, histogramCanvas.height);

        for (let x, y, i = 0; i <= 255; i++) {
            const value = vals[i];

            if (value === undefined) {
                continue;
            }

            y = Math.round((value / maxCount) * histogramCanvas.height);
            x = Math.round((i / 255) * histogramCanvas.width);

            ctx.lineTo(x, histogramCanvas.height - y);
        }

        ctx.lineTo(histogramCanvas.width, histogramCanvas.height);
        ctx.fill();
        ctx.stroke();
        ctx.closePath();
    };

    /*
       Re-runs whenever the element changes, and covers the case where it has
       already loaded by the time this sees it - an <img> that is complete will
       not fire load again, so the histogram would otherwise stay empty until the
       next photo. This used to be two pieces: an effect for the load handler and
       a separate block at setup for the already-loaded case, which read the
       element untracked and only worked because of render order.
    */
    createEffect(
        () => props.mediaElement,
        el => {
            if (!el) {
                return;
            }

            return el.nodeName === "VIDEO"
                ? followVideo(el as HTMLVideoElement)
                : followImage(el as HTMLImageElement);
        }
    );

    createEffect(
        () => [histogram(), channel()] as const,
        ([data, which]) => renderHistogram(data, which)
    );

    return (
        <>
            <form class="flex justify-around">
                <label class="label cursor-pointer">
                    <input
                        type="radio"
                        name="channel"
                        class="radio mr-2"
                        checked={channel() === _rgb}
                        onInput={() => setChannel(_rgb)}
                    />
                    <span class="label-text">RGB</span>
                </label>
                <label class="label cursor-pointer">
                    <input
                        type="radio"
                        name="channel"
                        class="radio mr-2"
                        checked={channel() === _r}
                        onInput={() => setChannel(_r)}
                    />
                    <span class="label-text">R</span>
                </label>
                <label class="label cursor-pointer">
                    <input
                        type="radio"
                        name="channel"
                        class="radio mr-2"
                        checked={channel() === _g}
                        onInput={() => setChannel(_g)}
                    />
                    <span class="label-text">G</span>
                </label>
                <label class="label cursor-pointer">
                    <input
                        type="radio"
                        name="channel"
                        class="radio mr-2"
                        checked={channel() === _b}
                        onInput={() => setChannel(_b)}
                    />
                    <span class="label-text">B</span>
                </label>
                <label class="label cursor-pointer">
                    <input
                        type="radio"
                        name="channel"
                        class="radio mr-2"
                        checked={channel() === _lum}
                        onInput={() => setChannel(_lum)}
                    />
                    <span class="label-text">Luminance</span>
                </label>
            </form>
            <div>
                <canvas class="histogram w-full h-[200px]" ref={histogramCanvas} />
            </div>
        </>
    );
};

export default HistogramCard;
