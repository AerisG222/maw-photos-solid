import { cleanup, render, screen } from "@solidjs/testing-library";
import { Show, createSignal, flush } from "solid-js";
import { afterEach, expect, test } from "vitest";

import { FullscreenProvider } from "../../_contexts/FullscreenContext";
import Layout from "./Layout";

afterEach(cleanup);

test("a page names the tab after its title, or after what it says to call it there", () => {
    const [pageTitle, setPageTitle] = createSignal<string>();

    render(() => (
        <FullscreenProvider>
            <Layout title="Media" pageTitle={pageTitle()} />
        </FullscreenProvider>
    ));

    expect(document.title).toBe("Media · MaW Photos");

    setPageTitle("Media Settings");
    flush();

    expect(document.title).toBe("Media Settings · MaW Photos");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Media");
});

test("the next page's name survives the last one leaving", () => {
    const [isFirst, setIsFirst] = createSignal(true);

    const { unmount } = render(() => (
        <FullscreenProvider>
            <Show when={isFirst()} fallback={<Layout pageTitle="People" />}>
                <Layout pageTitle="Places" />
            </Show>
        </FullscreenProvider>
    ));

    expect(document.title).toBe("Places · MaW Photos");

    setIsFirst(false);
    flush();
    expect(document.title).toBe("People · MaW Photos");

    // and with no page there at all, nothing goes on claiming to be one
    unmount();
    expect(document.title).toBe("MaW Photos");
});

test("the content is the page's main landmark", () => {
    render(() => (
        <FullscreenProvider>
            <Layout>
                <p>content</p>
            </Layout>
        </FullscreenProvider>
    ));

    expect(screen.getByRole("main").textContent).toBe("content");
});
