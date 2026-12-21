import { Component, For, Show, createMemo, createSignal } from "solid-js";

import { suspending } from "../../_contexts/api/_queryHooks";
import { useLandmarkSummary, useMediaLandmarks } from "../../_contexts/api/landmarks";
import { MediaLandmark, describeDistance } from "../../_models/Landmark";
import { Uuid } from "../../_models/Uuid";

import Icon from "../../_components/icon/Icon";
import Loading from "../../_components/loading/Loading";
import QueryBoundary from "../../_components/state/QueryBoundary";

// enough to answer "what is that?" without pushing the rest of the rail away
const SHOWN_AT_FIRST = 3;

interface Props {
    mediaId: Uuid | undefined;
}

/*
   The statues, monuments and buildings near where a photograph was taken -
   the Where card's answer to "what is that?", where the place names above it
   only say which town.

   Nearest first, three to start and the rest behind "more". Each opens in place
   to its Wikipedia overview, fetched only then: most readers never open one.

   Says nothing at all when there are none, which is most photographs - no
   location, nothing notable nearby, or an area the API has not looked up yet -
   and none of those is worth a line of its own.
*/
const NearbyLandmarks: Component<Props> = props => {
    const landmarks = suspending(useMediaLandmarks(() => props.mediaId));

    // what the reader opened, remembered against the photograph it was opened on,
    // so stepping to the next one starts closed and short again
    const [opened, setOpened] = createSignal<{ media: Uuid | undefined; id: string }>();
    const [expandedFor, setExpandedFor] = createSignal<Uuid | undefined>();

    const openId = () => {
        const open = opened();

        return open && open.media === props.mediaId ? open.id : undefined;
    };

    const showAll = () => expandedFor() !== undefined && expandedFor() === props.mediaId;

    const all = createMemo(() => landmarks.data ?? [], { lazy: true });
    const shown = () => (showAll() ? all() : all().slice(0, SHOWN_AT_FIRST));

    const toggle = (landmark: MediaLandmark) =>
        setOpened(openId() === landmark.id ? undefined : { media: props.mediaId, id: landmark.id });

    return (
        // keyed by the photo, so stepping to one not asked about yet brings the dots back
        <QueryBoundary
            errorTitle="Could not load what is nearby"
            skeleton={<Loading />}
            on={props.mediaId}
        >
            <Show when={all().length > 0}>
                <section class="mt-3 flex flex-col gap-1" aria-labelledby="nearby-landmarks">
                    <h3
                        id="nearby-landmarks"
                        class="px-2 text-xs font-semibold uppercase text-muted"
                    >
                        Nearby
                    </h3>

                    <ul class="flex flex-col gap-1" aria-label="Landmarks nearby">
                        <For each={shown()}>
                            {landmark => (
                                <li>
                                    <button
                                        type="button"
                                        class="flex w-full items-center gap-2 rounded-field px-2 py-1 text-left hover:bg-base-300 hover:text-primary"
                                        aria-expanded={openId() === landmark.id ? "true" : "false"}
                                        onClick={() => toggle(landmark)}
                                    >
                                        <Icon classes="icon-[ic--round-account-balance] shrink-0" />

                                        <span class="min-w-0 grow truncate">{landmark.title}</span>

                                        <span class="shrink-0 text-xs text-muted">
                                            {describeDistance(landmark)}
                                        </span>
                                    </button>

                                    <Show when={openId() === landmark.id}>
                                        <LandmarkOverview id={landmark.id} />
                                    </Show>
                                </li>
                            )}
                        </For>
                    </ul>

                    <Show when={!showAll() && all().length > SHOWN_AT_FIRST}>
                        <button
                            type="button"
                            class="btn btn-ghost btn-xs self-start"
                            onClick={() => setExpandedFor(props.mediaId)}
                        >
                            {all().length - SHOWN_AT_FIRST} more
                        </button>
                    </Show>
                </section>
            </Show>
        </QueryBoundary>
    );
};

/*
   One landmark's overview. Mounted only while open, so its query is asked for
   from the moment it exists - never made switched off and read.

   "Read more on Wikipedia" is also the attribution the extract's licence
   (CC BY-SA) asks for, so it is always shown.
*/
const LandmarkOverview: Component<{ id: string }> = props => {
    const summary = suspending(useLandmarkSummary(() => props.id));

    return (
        <div class="px-2 pt-1 pb-2">
            <QueryBoundary errorTitle="Could not load this from Wikipedia" skeleton={<Loading />}>
                <div class="flex flex-col gap-2 text-sm">
                    <Show when={summary.data?.description}>
                        {description => <p class="text-xs text-muted">{description()}</p>}
                    </Show>

                    <div class="flow-root">
                        <Show when={summary.data?.thumbnailUrl}>
                            {url => (
                                <img
                                    src={url()}
                                    alt=""
                                    loading="lazy"
                                    referrerpolicy="no-referrer"
                                    class="float-left mr-2 mb-1 w-20 rounded-field"
                                />
                            )}
                        </Show>

                        <Show when={summary.data?.extract}>{extract => <p>{extract()}</p>}</Show>
                    </div>

                    <a
                        href={summary.data?.articleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        class="link link-primary self-start text-xs"
                    >
                        Read more on Wikipedia
                    </a>
                </div>
            </QueryBoundary>
        </div>
    );
};

export default NearbyLandmarks;
