import { Component, For, Show, createMemo } from "solid-js";

import { suspending } from "../../_contexts/api/_queryHooks";
import { useMediaPlaces } from "../../_contexts/api/places";
import { Media } from "../../_models/Media";
import { broadestFirst, getPlaceKindName } from "../../_models/Place";
import { feedLink } from "../feed/_routes";

import Icon from "../../_components/icon/Icon";
import Loading from "../../_components/loading/Loading";
import QueryBoundary from "../../_components/state/QueryBoundary";
import RouteLink from "../../_router/RouteLink";
import NearbyLandmarks from "./NearbyLandmarks";

interface Props {
    activeMedia: Media | undefined;
}

/*
   Where a photograph was taken, by name.

   The MiniMap already says where on earth; this says what that place is called,
   and each name leads to everything else taken there. The data was being
   fetched for every photograph already - but only the admin-only Place Covers
   card read it, and framed it around choosing covers, so for everybody else the
   answer to "where was this?" was an unlabeled pin.

   One row per rung the geocode actually resolved, broadest first. Not every rung
   exists everywhere: Macao and Hong Kong have no state level.

   Below them, what stands nearby (NearbyLandmarks) - under a boundary of its
   own, since it is a separate question and one failing should not take the
   other with it.
*/
const WhereCard: Component<Props> = props => {
    const mediaId = () => props.activeMedia?.id;
    // read under the boundary below: the first answer waits there, a failure throws to it
    const places = suspending(useMediaPlaces(mediaId));

    // lazy, so it is first worked out where it is first read - under the boundary
    const ordered = createMemo(() => broadestFirst(places.data), { lazy: true });

    return (
        <>
            {/* keyed by the photo, so stepping to one not asked about yet brings the dots back */}
            <QueryBoundary
                errorTitle="Could not load where this was taken"
                skeleton={<Loading />}
                on={mediaId()}
            >
                <Show
                    when={ordered().length > 0}
                    fallback={
                        <p class="text-sm text-muted">
                            Nowhere the geocoder recognized - this photograph has no location, or
                            one too remote to name.
                        </p>
                    }
                >
                    <ol class="flex flex-col gap-1" aria-label="Where this was taken">
                        <For each={ordered()}>
                            {place => (
                                <li>
                                    <RouteLink
                                        link={feedLink({ kind: "place", id: place.id })}
                                        class="flex items-center gap-2 rounded-field px-2 py-1 hover:bg-base-300 hover:text-primary"
                                    >
                                        <Icon classes="icon-[ic--round-place] shrink-0" />

                                        <span class="min-w-0 grow">
                                            <span class="block truncate">{place.name}</span>
                                            <span class="block text-xs text-muted">
                                                {getPlaceKindName(place.kind)}
                                            </span>
                                        </span>

                                        {/* how much more there is to see there, which is
                                            what makes following the link worth it */}
                                        <span class="badge badge-sm">{place.mediaCount}</span>
                                    </RouteLink>
                                </li>
                            )}
                        </For>
                    </ol>
                </Show>
            </QueryBoundary>

            <NearbyLandmarks mediaId={mediaId()} />
        </>
    );
};

export default WhereCard;
