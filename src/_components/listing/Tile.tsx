import { ParentComponent, Show, createMemo } from "solid-js";
import type { JSX } from "@solidjs/web";
import { LinkOptions } from "@tanstack/solid-router";

import RouteLink from "../../_router/RouteLink";

import { ThumbnailSizeDefault, getThumbnailSize } from "../../_models/ThumbnailSize";
import { createImageReveal } from "../loading/_imageReveal";

export interface TileBadges {
    topLeft?: JSX.Element;
    topRight?: JSX.Element;
    bottomLeft?: JSX.Element;
    bottomRight?: JSX.Element;
}

interface Props {
    // where the tile leads - built with `linkOptions`, so it is checked
    link: LinkOptions;
    // absent where there is nothing published yet - a person with no face crop
    src: string | undefined;
    alt?: string;
    // a face is square; everything else takes the thumbnail's rectangle
    square?: boolean;
    /*
       Card chrome - a surface, a border, a hover lift. Categories and people are
       cards with a name under them; a media tile is the photograph and nothing
       else, so it sits on the page rather than on a card.
    */
    surface?: boolean;
    // shown in place of the image where there is none
    placeholder?: JSX.Element;
    // above the picture, for a category's year
    header?: JSX.Element;
    // below it, for a title or a name
    label?: JSX.Element;
    badges?: TileBadges;
    selected?: boolean;
    eager: boolean;
    title?: string;
    onClick?: (evt: MouseEvent) => void;
}

/*
   One item in a listing.

   The category, person and media tiles were three components which had each
   arrived at the same thing: a link wrapping a two-by-two box, an image that
   fades in once and is desaturated until hovered, badges pinned to the corners,
   and an optional line of text. Around ninety lines apiece, three times over,
   and they had already drifted - different rounding, different transitions,
   different ways of spelling the same hover.

   It sizes itself, which is the point of it being here rather than in each
   listing - no screen has to be told how big a tile is, or tell one.

   One size, and photographs at full color at rest. Both used to be settings:
   a three-step density, and a desaturation that lifted on hover. The density
   was never designed, it was salvaged - the old app had a thumbnail size and a
   page margin, sixteen combinations of one idea, and three named steps was the
   compromise that collapsed them. The dimming was worse than merely unused: it
   defaulted *on*, so a library of photographs showed them washed out until you
   pointed at one. The hover emphasis is still here - it is the lift and the
   shadow, which say the same thing without taking the color away.

   Places are deliberately not here. A place card is a different thing - a fixed
   width, a four-by-three cover and a footer of text - and forcing it into this
   shape would mean a prop for every way it differs.
*/
// the keys whose condition holds, as one class string
const classes = (list: Record<string, boolean>) =>
    Object.entries(list)
        .filter(([, on]) => on)
        .map(([name]) => name)
        .join(" ");

// one size for every tile, so it is worked out once rather than per tile
const SIZE = getThumbnailSize(ThumbnailSizeDefault);

const Tile: ParentComponent<Props> = props => {
    const width = () => SIZE.width;
    // a face crop is square, so its height follows its width rather than the ratio
    const height = () => (props.square ? SIZE.width : SIZE.height);

    const { loaded, reveal, ref: imgRef } = createImageReveal(() => props.src);

    /*
       Read once. A JSX prop is a getter, so every read of `props.badges`
       evaluated the caller's object again and made every badge in it again -
       each corner read twice, for its Show and its body. The extra copies were
       never on the page and never disposed, and still answered to everything
       they read: six hearts per tile, and the first of the six, not the one
       on screen, took the pulse.
    */
    const badges = createMemo(() => props.badges);
    // the same, for the label, which is read for its Show and its body
    const label = createMemo(() => props.label);

    return (
        <RouteLink
            link={props.link}
            onClick={evt => props.onClick?.(evt)}
            title={props.title}
            // one class string: TanStack's Link passes `class` through, but not `classList`
            class={classes({
                "group grid shrink-0 cursor-pointer overflow-hidden rounded-sm elev-hover": true,
                "border bg-base-200 hover:bg-base-300 hover:border-primary hover:text-primary":
                    !!props.surface,
                "border-secondary/20": !!props.surface && !props.selected,
                "border-primary bg-primary/10": !!props.selected,
                "border border-transparent hover:border-primary": !props.surface
            })}
        >
            {props.header}

            {/*
                Two by two, so a badge can be pinned to any corner of the picture.
                Filled like a skeleton tile, so a photo not here yet is a tile
                waiting for it: with nothing behind it, the page showed through
                every one, which on the way into a category read as the whole
                screen flashing to the background color before the photos landed.
            */}
            <div
                class="inline-grid grid-cols-2 grid-rows-2 overflow-hidden bg-base-200"
                style={{ width: `${width()}px`, height: `${height()}px` }}
            >
                <Show when={props.src} fallback={props.placeholder}>
                    <img
                        ref={imgRef}
                        src={props.src}
                        alt={props.alt ?? ""}
                        class={[
                            "col-span-full row-span-full block h-full w-full max-w-none object-cover transition-[filter,opacity] duration-[400ms] ease-out",
                            {
                                // no hover zoom: the thumbnail is served at exactly
                                // the size it is drawn, so scaling it up resamples a
                                // source with no spare pixels and the browser
                                // interpolates the composited layer while the
                                // transform runs - it reads as a blur that sharpens
                                // once the transition settles
                                "opacity-0": !loaded(),
                                "opacity-100": loaded()
                            }
                        ]}
                        loading={props.eager ? "eager" : "lazy"}
                        onLoad={reveal}
                        // never leave a failed load as an invisible gap
                        onError={reveal}
                    />
                </Show>

                <Show when={badges()?.topLeft}>
                    <div class="col-start-1 row-start-1 z-10 justify-self-start self-start">
                        {badges()?.topLeft}
                    </div>
                </Show>

                <Show when={badges()?.topRight}>
                    <div class="col-start-2 row-start-1 z-10 justify-self-end self-start">
                        {badges()?.topRight}
                    </div>
                </Show>

                <Show when={badges()?.bottomLeft}>
                    <div class="col-start-1 row-start-2 z-10 justify-self-start self-end">
                        {badges()?.bottomLeft}
                    </div>
                </Show>

                <Show when={badges()?.bottomRight}>
                    <div class="col-start-2 row-start-2 z-10 justify-self-end self-end">
                        {badges()?.bottomRight}
                    </div>
                </Show>
            </div>

            <Show when={label()}>
                {/* one line, of a fixed height - see TILE_TEXT_LINE */}
                <div
                    class="truncate px-1 text-center leading-6"
                    style={{ "max-width": `${width()}px` }}
                >
                    {label()}
                </div>
            </Show>
        </RouteLink>
    );
};

export default Tile;
