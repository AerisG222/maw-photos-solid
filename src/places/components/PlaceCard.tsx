import { Component, Show, useContext } from "solid-js";
import { LinkOptions } from "@tanstack/solid-router";

import { describePlaceAncestry, getPlaceKindName, Place } from "../../_models/Place";
import { createImageReveal } from "../../_components/loading/_imageReveal";
import { ListingSettingsContext } from "../../_contexts/settings/ListingSettingsContext";

import Icon from "../../_components/icon/Icon";
import RouteLink from "../../_router/RouteLink";

interface Props {
    place: Place;
    // where the tile leads. The browse drills into the places inside this one;
    // the admin screen drills to the panel where this one is changed
    // where the card leads - built with `linkOptions`, so it is checked
    link: LinkOptions;
    // where the place sits in the tree, shown while searching - results come from
    // anywhere in it, and two cities can share a name and even a parent
    showAncestry: boolean;
    eager: boolean;
    // whether the tile opens the photographs rather than the places inside. Shown
    // rather than left to be discovered by clicking, so a tile's destination is
    // legible before it is followed
    leadsToMedia?: boolean;
    // offered only where a cover can be chosen, which is the admin screen. Absent
    // on the browse, where the tile does one thing
    onChooseCover?: (place: Place) => void;
}

/*
   One place in a listing, shared by the browse and by the administration of the
   same tree. The tile itself drills in, so the cover button is the only thing on
   it that does something else.
*/
const PlaceCard: Component<Props> = props => {
    const [listing] = useContext(ListingSettingsContext);
    const coverUrl = () => props.place.coverUrl ?? undefined;
    const { loaded: coverLoaded, reveal, ref: imgRef } = createImageReveal(coverUrl);

    const chooseCover = (evt: MouseEvent) => {
        evt.preventDefault();
        evt.stopPropagation();

        props.onChooseCover?.(props.place);
    };

    return (
        <RouteLink
            link={props.link}
            class="group flex flex-col w-60 border border-secondary/20 rounded-sm bg-base-200
                hover:bg-base-300 hover:border-primary hover:text-primary elev-hover"
            title={`${props.place.name} (${props.place.mediaCount})`}
        >
            {/* covers are published at 320x240, so the tile is shaped to match */}
            <div class="relative w-full aspect-4/3 overflow-hidden rounded-t-sm bg-base-300">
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

                <Show when={props.leadsToMedia}>
                    <div class="absolute bottom-0 left-0 m-0.5 badge badge-sm opacity-70">
                        <Icon classes="icon-[ic--round-image]" />
                    </div>
                </Show>
            </div>

            {/* the cover button lives on this line, so editing keeps it without labels */}
            <Show when={listing.labels.places || props.onChooseCover}>
                <div class="flex items-center gap-1 px-2 py-1">
                    <div class="min-w-0 grow text-center">
                        <Show when={listing.labels.places}>
                            <div class="truncate">{props.place.name}</div>

                            <Show when={props.showAncestry && props.place.ancestorNames.length > 0}>
                                <div class="truncate text-xs text-muted">
                                    {describePlaceAncestry(props.place)}
                                </div>
                            </Show>
                        </Show>
                    </div>

                    <Show when={props.onChooseCover}>
                        <button
                            class="btn btn-xs btn-ghost text-primary"
                            title={props.place.coverUrl ? "Replace Cover" : "Choose Cover"}
                            onClick={chooseCover}
                        >
                            <Icon classes="icon-[ic--round-photo-camera] text-lg" />
                        </button>
                    </Show>
                </div>
            </Show>
        </RouteLink>
    );
};

export default PlaceCard;
