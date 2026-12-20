import { Component, Show, useContext } from "solid-js";
import type { JSX } from "@solidjs/web";
import { LinkOptions } from "@tanstack/solid-router";

import { describePlaceAncestry, getPlaceKindName, Place } from "../../_models/Place";
import { createImageReveal } from "../../_components/loading/_imageReveal";
import { ListingSettingsContext } from "../../_contexts/settings/ListingSettingsContext";

import Icon from "../../_components/icon/Icon";
import RouteLink from "../../_router/RouteLink";

interface Props {
    place: Place;
    // where the tile leads - the places inside this one, or for a leaf its
    // photographs. Built with `linkOptions`, so it is checked
    link: LinkOptions;
    // where this place's photographs are, whatever the tile leads to - the
    // shortcut past the levels below it
    mediaLink?: LinkOptions;
    // where the place sits in the tree, shown while searching - results come from
    // anywhere in it, and two cities can share a name and even a parent
    showAncestry: boolean;
    eager: boolean;
    // an admin's menu for this place, over the picture's free corner. Absent for
    // everybody else
    actions?: JSX.Element;
}

/*
   One place in a listing. The tile drills in; its corners do the rest - the
   photographs taken there in one, and an admin's corrections in another.

   The tile's link is stretched over the card rather than wrapping it, with the
   corners laid above it as siblings. A link or a button inside a link is not
   valid HTML - browsers split nested links apart, and assistive technology
   reads the inner control as part of the outer one - and as siblings the
   photographs link is a real link, so it can be opened in a new tab. What is
   drawn over the link lets the pointer through to it, except the corners.
*/
const PlaceCard: Component<Props> = props => {
    const [listing] = useContext(ListingSettingsContext);
    const coverUrl = () => props.place.coverUrl ?? undefined;
    const { loaded: coverLoaded, reveal, ref: imgRef } = createImageReveal(coverUrl);

    const cornerClass =
        "pointer-events-auto flex items-center justify-center w-7 h-6 rounded-sm bg-base-100/80 " +
        "text-base-content hover:bg-primary hover:text-primary-content transition-colors duration-150 ease-out";

    return (
        <div
            class="group relative flex flex-col w-60 border border-secondary/20 rounded-sm bg-base-200
                hover:bg-base-300 hover:border-primary hover:text-primary elev-hover"
        >
            <RouteLink
                link={props.link}
                class="tile-link absolute inset-0 rounded-sm outline-none"
                title={`${props.place.name} (${props.place.mediaCount})`}
                aria-label={props.place.name}
            />

            {/* covers are published at 320x240, so the tile is shaped to match */}
            <div class="pointer-events-none relative w-full aspect-4/3 overflow-hidden rounded-t-sm bg-base-300">
                <Show
                    when={coverUrl()}
                    fallback={
                        <div class="flex w-full h-full items-center justify-center text-base-content/40">
                            <Icon classes="icon-[ic--round-add-photo-alternate] text-4xl" />
                        </div>
                    }
                >
                    <img
                        ref={imgRef}
                        src={coverUrl()}
                        alt={props.place.name}
                        class={{
                            block: true,
                            "w-full": true,
                            "h-full": true,
                            "object-cover": true,
                            "transition-opacity": true,
                            "duration-[400ms]": true,
                            "ease-out": true,
                            "opacity-0": !coverLoaded(),
                            "opacity-100": coverLoaded()
                        }}
                        loading={props.eager ? "eager" : "lazy"}
                        onLoad={reveal}
                        // never leave a failed load as an invisible gap
                        onError={reveal}
                    />
                </Show>

                <Show when={listing.labels.places}>
                    <div class="absolute top-0 left-0 m-0.5 badge badge-sm opacity-70">
                        {getPlaceKindName(props.place.kind)}
                    </div>

                    <div class="absolute bottom-0 right-0 m-0.5 badge badge-sm opacity-70">
                        {props.place.mediaCount}
                    </div>
                </Show>

                <Show when={props.actions}>
                    <div class="absolute top-0 right-0 m-0.5">{props.actions}</div>
                </Show>

                <Show when={props.mediaLink}>
                    <RouteLink
                        link={props.mediaLink!}
                        class={`absolute bottom-0 left-0 m-0.5 ${cornerClass}`}
                        title={`Photos taken in ${props.place.name}`}
                        aria-label={`Photos taken in ${props.place.name}`}
                    >
                        <Icon classes="icon-[ic--round-image]" />
                    </RouteLink>
                </Show>
            </div>

            <Show when={listing.labels.places}>
                <div class="pointer-events-none px-2 py-1 text-center">
                    <div class="truncate">{props.place.name}</div>

                    <Show when={props.showAncestry && props.place.ancestorNames.length > 0}>
                        <div class="truncate text-xs text-muted">
                            {describePlaceAncestry(props.place)}
                        </div>
                    </Show>
                </div>
            </Show>
        </div>
    );
};

export default PlaceCard;
