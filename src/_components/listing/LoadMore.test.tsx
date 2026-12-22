import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";

import LoadMore from "./LoadMore";

// jsdom lays nothing out, so being near the end is reported by hand
let report: (isIntersecting: boolean) => void;

class FakeIntersectionObserver {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        report = isIntersecting => callback([{ isIntersecting }]);
    }

    observe() {
        /* reported by hand */
    }

    disconnect() {
        /* nothing to stop */
    }
}

const real = globalThis.IntersectionObserver;

beforeAll(() => {
    globalThis.IntersectionObserver =
        FakeIntersectionObserver as unknown as typeof IntersectionObserver;
});

// put back: test files share these globals
afterAll(() => {
    globalThis.IntersectionObserver = real;
});

afterEach(cleanup);

const onLoad = vi.fn();

beforeEach(() => onLoad.mockClear());

const renderLoadMore = () => {
    const [hasMore, setHasMore] = createSignal(true);
    const [isLoading, setIsLoading] = createSignal(false);
    const [failed, setFailed] = createSignal(false);

    render(() => (
        <LoadMore hasMore={hasMore()} isLoading={isLoading()} failed={failed()} onLoad={onLoad} />
    ));

    return { setHasMore, setIsLoading, setFailed };
};

describe("asking for the next page", () => {
    test("waits until the end is near", () => {
        renderLoadMore();

        flush();
        expect(onLoad).not.toHaveBeenCalled();

        report(true);

        flush();
        expect(onLoad).toHaveBeenCalledOnce();
    });

    // which feed to ask for is a signal; read untracked it is a warning, which fails a test here
    test("may read whatever it needs to ask", () => {
        const [feed, setFeed] = createSignal("ann");
        const asked: string[] = [];

        render(() => (
            <LoadMore hasMore isLoading={false} failed={false} onLoad={() => asked.push(feed())} />
        ));

        setFeed("bob");
        flush();
        report(true);
        flush();

        expect(asked).toEqual(["bob"]);
    });

    test("does not ask again while a page is on its way", () => {
        const { setIsLoading } = renderLoadMore();

        setIsLoading(true);
        report(true);

        flush();
        expect(onLoad).not.toHaveBeenCalled();
    });

    // a short page leaves the end near: the observer watching afresh says so, and asks again
    test("asks again if the end is still near when a page lands", () => {
        const { setIsLoading } = renderLoadMore();

        // each its own frame, as in the page: written in one, they would cancel out
        report(true);
        flush();
        setIsLoading(true);
        flush();
        setIsLoading(false);
        flush();
        // what a new observer reports on its first look, once the page is drawn
        report(true);
        flush();

        expect(onLoad).toHaveBeenCalledTimes(2);
    });

    /*
       Not on the strength of what was reported before the page arrived: that
       was before its rows were drawn, and the random stack asked for four
       pages where two filled the screen.
    */
    test("does not ask again on the last report alone when a page lands", () => {
        const { setIsLoading } = renderLoadMore();

        report(true);
        flush();
        setIsLoading(true);
        flush();
        setIsLoading(false);
        flush();

        expect(onLoad).toHaveBeenCalledOnce();

        // the page filled the screen: the end is out of reach
        report(false);
        flush();

        expect(onLoad).toHaveBeenCalledOnce();
    });

    test("stops when there is nothing left", () => {
        const { setHasMore } = renderLoadMore();

        setHasMore(false);
        report(true);

        flush();
        expect(onLoad).not.toHaveBeenCalled();
    });
});

describe("a page that fails", () => {
    test("is not retried on its own, however near the end is", () => {
        const { setFailed, setIsLoading } = renderLoadMore();

        report(true);
        onLoad.mockClear();

        setIsLoading(true);
        setFailed(true);
        setIsLoading(false);

        flush();
        expect(onLoad).not.toHaveBeenCalled();
    });

    test("offers a retry", () => {
        const { setFailed } = renderLoadMore();

        setFailed(true);
        flush();
        fireEvent.click(screen.getByRole("button", { name: "Retry" }));

        expect(onLoad).toHaveBeenCalledOnce();
    });
});
