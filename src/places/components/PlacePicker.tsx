import { Component, For, Show, createMemo, createSignal } from "solid-js";

import { usePlaces } from "../../_contexts/api/places";
import { suspending } from "../../_contexts/api/_queryHooks";
import { describePlaceAncestry, getPlaceKindName, Place, PlaceKind } from "../../_models/Place";
import { Uuid } from "../../_models/Uuid";

import Loading from "../../_components/loading/Loading";
import EmptyState from "../../_components/state/EmptyState";
import QueryBoundary from "../../_components/state/QueryBoundary";
import Tooltip from "../../_components/tooltip/Tooltip";
import { isEnterToSubmit } from "../../_components/input/_enterToSubmit";

interface Props {
    // which kinds may be picked. Applied here rather than by the API, which
    // takes a single kind - a move offers every level above the place, and the
    // whole tree is a few hundred nodes, so narrowing the answer costs nothing
    kinds: PlaceKind[];
    excludeIds: Uuid[];
    selected: Place | undefined;
    onSelect: (place: Place) => void;
}

/*
   Finds the *other* place a correction refers to - the duplicate to fold in, or
   the parent to move under.

   Searching rather than drilling, because the place being looked for is by
   definition somewhere the admin would not think to drill: the duplicates worth
   merging sit in different branches, and a place needing a new parent is in the
   wrong one. With nothing typed the API answers with the countries, which is
   where a re-parent usually starts.
*/
const PlacePicker: Component<Props> = props => {
    const [term, setTerm] = createSignal("");
    const [search, setSearch] = createSignal("");

    const filter = () => ({
        parentId: undefined,
        search: search()
    });

    // read under the boundary below: each search's first answer waits there
    const places = suspending(usePlaces(filter));

    // lazy, so it is first worked out where it is first read - under the boundary
    const matches = createMemo(
        () =>
            (places.data ?? []).filter(
                place => props.kinds.includes(place.kind) && !props.excludeIds.includes(place.id)
            ),
        { lazy: true }
    );

    return (
        <div class="flex flex-col gap-2">
            <div class="flex gap-2">
                <input
                    type="text"
                    placeholder="Find a Place"
                    aria-label="Find a Place"
                    class="input input-bordered input-sm grow"
                    value={term()}
                    onInput={evt => setTerm(evt.currentTarget.value)}
                    onKeyDown={evt => {
                        if (isEnterToSubmit(evt)) {
                            setSearch(term().trim());
                        }
                    }}
                />

                <Tooltip
                    as="button"
                    content="Search"
                    class="btn btn-sm btn-primary btn-outline"
                    aria-label="Search"
                    onClick={() => setSearch(term().trim())}
                >
                    <span class="icon-[ic--round-search]" />
                </Tooltip>
            </div>

            <div class="h-64 overflow-y-auto border border-base-content/20 rounded-sm">
                {/* keyed by the search, so a new one brings the dots back */}
                <QueryBoundary
                    errorTitle="Could not load places"
                    skeleton={<Loading />}
                    on={search()}
                >
                    <Show
                        when={matches().length > 0}
                        fallback={
                            <EmptyState
                                icon="icon-[ic--round-search-off]"
                                title="No places match that name"
                            />
                        }
                    >
                        <For each={matches()}>
                            {place => (
                                <button
                                    class={[
                                        "flex w-full items-center gap-2 px-2 py-1 text-left cursor-pointer hover:bg-base-300",
                                        {
                                            "bg-primary/10": place.id === props.selected?.id
                                        }
                                    ]}
                                    aria-pressed={
                                        place.id === props.selected?.id ? "true" : "false"
                                    }
                                    onClick={() => props.onSelect(place)}
                                >
                                    <span class="min-w-0 grow">
                                        <span class="block truncate">{place.name}</span>

                                        <Show when={place.ancestorNames.length > 0}>
                                            <span class="block truncate text-xs text-muted">
                                                {describePlaceAncestry(place)}
                                            </span>
                                        </Show>
                                    </span>

                                    <span class="badge badge-sm opacity-70">
                                        {getPlaceKindName(place.kind)}
                                    </span>

                                    <span class="badge badge-sm opacity-70">
                                        {place.mediaCount}
                                    </span>
                                </button>
                            )}
                        </For>
                    </Show>
                </QueryBoundary>
            </div>
        </div>
    );
};

export default PlacePicker;
