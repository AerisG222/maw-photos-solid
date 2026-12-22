import { ParentComponent, Show, children, createSignal, merge, useContext } from "solid-js";
import type { JSX } from "@solidjs/web";

import { FullscreenContext } from "../../_contexts/FullscreenContext";
import { ScrollContainerProvider } from "./ScrollContainerContext";
import { createScrollRestoration } from "./_scrollRestore";
import PageHeader from "./PageHeader";
import StickyHeader from "./StickyHeader";
import { usePageTitle } from "./usePageTitle";

interface Props {
    xPad?: boolean;
    // fill: the page manages its own height (e.g. media detail). The content
    // area fills its cell and does not scroll, so children can distribute the
    // available space with flex/grid instead of computing pixel offsets.
    fill?: boolean;
    title?: string;
    // the name of the page for the browser tab, where `title` is missing or says too little there
    pageTitle?: string;
    // the page's controls, on the row with the title - see PageHeader
    titleActions?: JSX.Element;
    /*
       Rendered where the title would be, for a screen whose heading is a
       component rather than a string - the place chain, which names where you
       are *and* is the way back out of it. A screen passes one or the other,
       never both: they answer the same question.
    */
    header?: JSX.Element;
    toolbar?: JSX.Element;
    sidebar?: JSX.Element;
}

const Layout: ParentComponent<Props> = props => {
    const merged = merge({ xPad: true }, props);

    usePageTitle(() => props.pageTitle ?? props.title);

    const toolbar = children(() => props.toolbar);
    const sidebar = children(() => props.sidebar);
    const header = children(() => props.header);
    /*
       Fullscreen takes the chrome away entirely rather than fading it.

       This used to hide it on an idle timer, for a fullscreen *view* that still
       drew a toolbar and a rail around the photograph. There is no such view
       now - fullscreen is a state the grid enters, and in it the photograph is
       the whole screen. Nothing to dim, nothing to keep up under a resting
       pointer, and one button to leave by.
    */
    const [fullscreen] = useContext(FullscreenContext);

    // handed to the listings inside, which need to know what is on screen
    const [scroller, setScroller] = createSignal<HTMLElement>();

    // and remembers where it was scrolled to, for Back to come back to - see _scrollRestore
    createScrollRestoration(scroller);

    return (
        <div
            /*
               Three slots: chrome, content, inspector rail.

               From `md` up they are three columns - rail, page, rail. Below it
               the content takes the whole upper area and the two strips share
               one row along the bottom, which is where a thumb is. The chrome
               used to sit along the top on a phone, and the Inspector's row was
               a literal `0`: a blunt way of saying it does not exist there,
               which it did not, because it was a fixed 500px column.

               Each slot is placed explicitly rather than by source order,
               because the two orders differ. The chrome comes first in the DOM
               so the tab order and a screen reader reach the navigation before
               the page, and last on screen on a phone.
            */
            class="grid w-full h-full min-h-0
            grid-rows-[minmax(0,1fr)_max-content] grid-cols-[minmax(0,1fr)_max-content]
            md:grid-rows-[100%] md:grid-cols-[max-content_minmax(0,1fr)_max-content]"
        >
            <Show when={!fullscreen.isFullscreen}>
                <div class="row-start-2 col-start-1 md:row-start-1 md:col-start-1 flex">
                    {toolbar()}
                </div>
            </Show>

            {/* a landmark, so a screen reader can jump past the navigation and the toolbar */}
            <main
                ref={setScroller}
                class={[
                    "stage-backdrop row-start-1 col-span-2 md:row-start-1 md:col-start-2 md:col-span-1",
                    {
                        "px-2": merged.xPad,
                        "overflow-y-auto": !merged.fill,
                        "h-full min-h-0 overflow-hidden": !!merged.fill
                    }
                ]}
            >
                <div class={{ "h-full": !!merged.fill }}>
                    <Show when={!!props.title}>
                        <PageHeader title={props.title} actions={props.titleActions} />
                    </Show>

                    {/* the place chain, which is the way back up and can wrap */}
                    <Show when={header()}>
                        <StickyHeader fromMd>{header()}</StickyHeader>
                    </Show>

                    {/*
                        The content is read here, not resolved up front like the
                        other slots: a component finds a context by where it is
                        made, and made above this provider, nothing inside could
                        see the scroller. Every listing then fell back to drawing
                        all of its items - none had ever been windowed.
                    */}
                    <ScrollContainerProvider element={scroller}>
                        {props.children}
                    </ScrollContainerProvider>
                </div>
            </main>

            <Show when={!fullscreen.isFullscreen}>
                <div class="row-start-2 col-start-2 md:row-start-1 md:col-start-3 flex">
                    {sidebar()}
                </div>
            </Show>
        </div>
    );
};

export default Layout;
