import {
    Component,
    createSignal,
    onCleanup,
    onSettled,
    Show,
    createEffect,
    useContext
} from "solid-js";
import type { JSX } from "@solidjs/web";
import { useRouter } from "@tanstack/solid-router";
import { useGoTo } from "./services/_navigation";
import { createElementSize, createWindowSize } from "@solid-primitives/resize-observer";

import { SlideshowService } from "./services/SlideshowService";
import { IMediaService } from "./services/IMediaService";
import { MediaViewGrid } from "../_models/MediaView";
import { favoriteSetter } from "../_models/utils/FavoriteUtils";
import { Media } from "../_models/Media";
import { useMediaFavorite } from "../_contexts/api/media";
import { FullscreenContext } from "../_contexts/FullscreenContext";
import { isEditableTarget } from "../_components/shortcuts/_util";
import { escapeAction } from "./_escape";

import MediaToolbar from "./MediaToolbar";
import Toolbar from "./Toolbar";
import CategoryBreadcrumb from "../_components/categories/CategoryBreadcrumb";
import StickyCategoryHeader from "../_components/categories/StickyCategoryHeader";
import Inspector from "../_components/inspector/Inspector";
import Layout from "../_components/layout/Layout";
import MediaGrid from "../_media/MediaGrid";
import LoadMore from "../_components/listing/LoadMore";
import { needsMoreMedia } from "./_needsMoreMedia";
import QueryBoundary from "../_components/state/QueryBoundary";
import SkeletonGrid from "../_components/loading/SkeletonGrid";
import Icon from "../_components/icon/Icon";
import MainItem from "./MainItem";
import { usePrefetchNeighbors } from "./usePrefetchNeighbors";
import Tooltip from "../_components/tooltip/Tooltip";
import RouteLink from "../_router/RouteLink";

interface Props {
    mediaService: IMediaService;
    slideshowService: SlideshowService;
    // names the feed when it is not self-evident from the media - a person's
    // photos span categories, so the breadcrumbs alone do not say whose they are
    title?: string;
    // the feed's controls, at the far end of the row its name is on
    titleActions?: JSX.Element;
    // a heading that is a component rather than a string - see Layout. The place
    // feeds pass their chain, which names the place and walks back up the tree
    header?: JSX.Element;
    // controls belonging to the feed rather than to the grid, e.g. the filters
    // on a person's media. They sit in the toolbar so they stay reachable when
    // the feed they narrow comes back empty
    toolbarExtras?: JSX.Element;
    // rendered ahead of the view links - see Toolbar
    toolbarLeading?: JSX.Element;
    // how many navigation entries `toolbarLeading` holds - see Toolbar
    toolbarLeadingNavCount?: number;
    // shown in place of the tiles when the feed holds nothing, which a filtered
    // feed legitimately can
    emptyState?: JSX.Element;
    /*
       Where the breadcrumbs go, which is a question about the feed rather than a
       preference. A category's grid names the category above the tiles; a
       person's spans categories, so the trail only means something on the
       photograph itself. Always shown in one place or the other - the toggles
       that used to hide them are gone.
    */
    showBreadcrumbsOnGrid: boolean;
    showBreadcrumbsOnMedia: boolean;
    /*
       For a grid still on its way, or that never arrived. Read inside the
       content area's QueryBoundary - see awaitQueries - so the toolbar and the
       Inspector are up from the first frame: gating the whole Layout on loading
       meant the chrome vanished on the way into every category and was drawn
       again when the photos landed. The open photo is outside it too.
    */
    awaitLoaded: () => void;
    // what the grid is an answer to; another one brings the skeleton back
    loadKey?: unknown;
    errorTitle?: string;
}

const ViewGrid: Component<Props> = props => {
    // the photos either side of the open one, ready before they are stepped to
    usePrefetchNeighbors({
        get mediaService() {
            return props.mediaService;
        },
        view: MediaViewGrid
    });

    const setIsFavoriteMutation = useMediaFavorite();
    /*
       The enlarged photograph reads its pixels for the histogram card, which can
       now be opened here - a plain variable would notify nobody when it is set.
    */
    const [mediaElement, setMediaElement] = createSignal<
        HTMLImageElement | HTMLVideoElement | undefined
    >();
    const [absoluteDivStyle, setAbsoluteDivStyle] = createSignal({});
    const [fullscreen, { setFullscreen }] = useContext(FullscreenContext);
    const goTo = useGoTo();
    const router = useRouter();

    const activeMedia = () => props.mediaService.getActiveMedia();

    /*
       The list is out of reach behind an open photo, so nothing is scrolling toward
       its end - but next and the slideshow are, and would stop at the last photo
       loaded as if it were the last one there is.
    */
    const shouldRequestMore = () => {
        const service = props.mediaService;
        const active = activeMedia();

        if (
            !active ||
            !service.canRequestMore() ||
            service.isRequestingMore() ||
            service.requestMoreFailed()
        ) {
            return false;
        }

        const list = service.getMediaList();

        return needsMoreMedia(service.getCurrIndex(list, active.id), list.length);
    };

    createEffect(shouldRequestMore, more => {
        if (more) {
            props.mediaService.requestMore();
        }
    });

    /*
       Fullscreen is a state of this view, not a place of its own.

       It was a route per area that rendered the same photograph through the
       same `MainItem`, with a toolbar and a rail still around it. What it
       actually offered was the absence of everything else - so it is a toggle
       here, and `Layout` and `PrimaryNav` stand down while it is on.

       Only ever on with a photograph open: stepping back to the tiles is
       leaving the thing that was filling the screen, so it turns itself off
       rather than leaving an empty black page with one button on it.
    */
    const isFullscreen = () => fullscreen.isFullscreen && !!activeMedia();

    createEffect(
        () => fullscreen.isFullscreen && !activeMedia(),
        stranded => {
            if (stranded) {
                setFullscreen(false);
            }
        }
    );

    // the view is being left entirely - a different area, a different feed
    onCleanup(() => setFullscreen(false));

    // Escape backs out one layer at a time - the order lives in `_escape`

    /*
       Back to the listing the photo was opened from, when it was - the photo and
       every neighbor stepped to since share that one entry, so going back is
       closing it, and leaves nothing behind for Back to unwind. A photo arrived
       at any other way - a link, a reload - has no listing behind it, and is
       replaced by the grid instead.
    */
    /*
       Once per entry. A tap on a touch screen closes twice - the tap handler
       clicks the photo for a video that swallows taps, and the browser clicks
       it too - and going back twice left the listing as well as the photo.
       Back has not landed by the second, so the entry says it is the same one.
    */
    let closedFrom: string | undefined;

    const closeActiveMedia = () => {
        props.slideshowService.stop();

        const location = router.state.location;

        if (location.state.openedFromListing) {
            if (closedFrom === location.state.__TSR_key) {
                return;
            }

            closedFrom = location.state.__TSR_key;
            router.history.back();
        } else {
            goTo(props.mediaService.getEntryLinkByView(MediaViewGrid), { replace: true });
        }
    };

    onSettled(() => {
        const onKeyDown = (evt: KeyboardEvent) => {
            if (evt.key !== "Escape") {
                return;
            }

            const action = escapeAction({
                handled: evt.defaultPrevented,
                typing: isEditableTarget(evt.target),
                /*
                   Focus is held inside an open dialog, so that is where the key
                   lands. Kobalte closes a dialog on Escape from a listener on the
                   window, as this is, and marks the key as answered - but this
                   one was registered when the view mounted, before any dialog
                   opened, so it runs first and would close the photograph too.
                */
                inDialog:
                    evt.target instanceof Element &&
                    !!evt.target.closest('[role="dialog"], [role="alertdialog"]'),
                isFullscreen: fullscreen.isFullscreen,
                hasActiveMedia: !!activeMedia()
            });

            if (action === "none") {
                return;
            }

            evt.preventDefault();

            if (action === "exitFullscreen") {
                setFullscreen(false);
            } else {
                closeActiveMedia();
            }
        };

        window.addEventListener("keydown", onKeyDown);

        return () => window.removeEventListener("keydown", onKeyDown);
    });

    const [sizeTarget, setSizeTarget] = createSignal<HTMLElement | undefined>(undefined);
    const elSize = createElementSize(sizeTarget);
    const windowSize = createWindowSize();
    let sizeDiv!: HTMLDivElement;

    const setIsFavorite = favoriteSetter(setIsFavoriteMutation);

    /*
       Measured from where the stage actually is, rather than assumed to be flush
       with the bottom-right of the window. It no longer is: the inspector docks
       to the right of it, and deriving `left` from the window width put the
       enlarged photograph underneath the panel.

       The element's own size is read first so this re-runs when the panel opens
       and closes - the rect is not reactive on its own.
    */
    createEffect(
        () =>
            [
                sizeTarget(),
                elSize.width,
                elSize.height,
                windowSize.width,
                windowSize.height
            ] as const,
        ([target]) => {
            const rect = target?.getBoundingClientRect();

            if (rect) {
                setAbsoluteDivStyle({
                    left: `${rect.left}px`,
                    width: `${rect.width}px`,
                    top: `${rect.top}px`,
                    height: `${rect.height}px`
                });
            }
        }
    );

    onSettled(() => {
        if (sizeDiv) {
            setSizeTarget(sizeDiv.parentElement?.parentElement ?? undefined);
        }
    });

    return (
        <Layout
            title={props.title}
            titleActions={props.titleActions}
            header={props.header}
            toolbar={
                <Toolbar
                    mediaService={props.mediaService}
                    activeCategory={props.mediaService.getActiveCategory()}
                    activeMedia={props.mediaService.getActiveMedia()}
                    leading={props.toolbarLeading}
                    leadingNavCount={props.toolbarLeadingNavCount}
                >
                    <MediaToolbar
                        view={MediaViewGrid}
                        mediaService={props.mediaService}
                        slideshowService={props.slideshowService}
                        extras={props.toolbarExtras}
                    />
                </Toolbar>
            }
            sidebar={
                <Inspector
                    view={MediaViewGrid}
                    activeCategory={props.mediaService.getActiveCategory()}
                    activeMedia={props.mediaService.getActiveMedia()}
                    mediaElement={mediaElement()}
                    enableCategoryTeaser={props.mediaService.canChooseCategoryTeaser()}
                    requestMoveNext={() => props.mediaService.moveNext()}
                />
            }
        >
            <Show when={props.mediaService.getActiveMedia()}>
                {/*
                       A column, so the photo gets the height the breadcrumb does
                       not. This box is sized to the visible stage; a breadcrumb
                       above a link that then claimed the full height again put
                       everything inside it - the foot of the photo included -
                       that much below the bottom of the screen.
                    */}
                <div
                    class={[
                        "flex flex-col overflow-hidden",
                        {
                            "absolute z-30 bg-base-100/92": !isFullscreen(),
                            // over everything, including the chrome's own stacking
                            "fixed inset-0 z-50 bg-base-100": isFullscreen()
                        }
                    ]}
                    style={isFullscreen() ? undefined : absoluteDivStyle()}
                >
                    <Show when={props.showBreadcrumbsOnMedia && !isFullscreen()}>
                        <CategoryBreadcrumb
                            showTitleAsLink={true}
                            category={props.mediaService.getActiveCategory()}
                        />
                    </Show>

                    <RouteLink
                        link={props.mediaService.getEntryLinkByView(MediaViewGrid)}
                        class="flex flex-1 min-h-0"
                        // still a link, for the address it shows and a
                        // middle click; a plain click closes as Escape does
                        onClick={evt => {
                            if (
                                evt.button !== 0 ||
                                evt.metaKey ||
                                evt.ctrlKey ||
                                evt.shiftKey ||
                                evt.altKey
                            ) {
                                return;
                            }

                            evt.preventDefault();
                            closeActiveMedia();
                        }}
                    >
                        <MainItem
                            media={props.mediaService.getActiveMedia()!}
                            moveNext={() => props.mediaService.moveNext()}
                            movePrevious={() => props.mediaService.movePrevious()}
                            setActiveMediaElement={el => setMediaElement(el)}
                            setIsFavorite={setIsFavorite}
                        />
                    </RouteLink>

                    {/*
                            The one thing on screen that is not the photograph.

                            Bottom left, small, and away from the swipe that
                            moves between photographs. Escape does the same, but
                            a key nobody can see is not a way out on a touch
                            screen - and the toolbar that would otherwise offer
                            one is exactly what fullscreen has taken away.
                        */}
                    <Show when={isFullscreen()}>
                        <Tooltip
                            as="button"
                            content="Leave fullscreen"
                            shortcutKeys={["esc"]}
                            placement="right"
                            class="fixed bottom-4 left-4 z-50 flex items-center gap-1 rounded-field bg-base-300/70 px-3 py-2 text-base-content opacity-60 transition-opacity duration-150 ease-out hover:opacity-100 focus-visible:opacity-100"
                            onClick={() => setFullscreen(false)}
                            aria-label="Leave fullscreen"
                        >
                            <Icon classes="icon-[ic--round-fullscreen-exit] text-lg" />
                        </Tooltip>
                    </Show>
                </div>
            </Show>

            <div ref={sizeDiv}>
                <QueryBoundary
                    errorTitle={props.errorTitle ?? "Could not load these photos"}
                    skeleton={<SkeletonGrid />}
                    on={props.loadKey}
                >
                    {props.awaitLoaded()}

                    <Show when={props.showBreadcrumbsOnGrid}>
                        <StickyCategoryHeader
                            category={props.mediaService.getActiveCategory()}
                            actions={props.titleActions}
                        />
                    </Show>

                    <Show
                        when={props.mediaService.getMediaList().length > 0}
                        fallback={props.emptyState}
                    >
                        <MediaGrid
                            mediaLinkBuilder={(media: Media) =>
                                props.mediaService.getMediaLinkByView(MediaViewGrid, media)
                            }
                            items={props.mediaService.getMediaList()}
                            setIsFavorite={setIsFavorite}
                        />
                    </Show>

                    <LoadMore
                        hasMore={props.mediaService.canRequestMore()}
                        isLoading={props.mediaService.isRequestingMore()}
                        failed={props.mediaService.requestMoreFailed()}
                        onLoad={() => props.mediaService.requestMore()}
                    />
                </QueryBoundary>
            </div>
        </Layout>
    );
};

export default ViewGrid;
