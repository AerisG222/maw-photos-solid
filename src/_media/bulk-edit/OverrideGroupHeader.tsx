import { Component, Show } from "solid-js";

import { Uuid } from "../../_models/Uuid";
import { FarMeters, formatMeters } from "./_movedGps";
import { OverrideGroup } from "./_overrideGroups";
import { mediaItems } from "./SelectionScope";

interface Props {
    group: OverrideGroup<{ id: Uuid }>;
    onSelect: (ids: Uuid[]) => void;
}

/*
   Above the photos sharing an override: how many, how spread out they were
   before it, and a way to choose just the ones that came from far away.

   A full width item of the grid's own wrapping row, so the photos stay one list.
*/
const OverrideGroupHeader: Component<Props> = props => {
    const count = () => props.group.items.length;
    const spots = () => props.group.spotsBefore;

    return (
        <div class="basis-full flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-base-content/20 px-2 pt-3 pb-1">
            <h2 class="text-sm font-bold">
                <Show
                    when={props.group.override}
                    fallback={`${count()} ${mediaItems(count())} without an override`}
                >
                    {override => (
                        <>
                            {count()} {mediaItems(count())} at {override().latitude.toFixed(5)},{" "}
                            {override().longitude.toFixed(5)}
                        </>
                    )}
                </Show>
            </h2>
            {/* not on the value itself: 0 is an answer */}
            <Show when={props.group.maxMeters !== undefined}>
                <span class="text-sm text-muted">
                    from {spots()} original {spots() === 1 ? "location" : "locations"}, up to{" "}
                    {formatMeters(props.group.maxMeters!)} away
                </span>
            </Show>
            <div class="ml-auto flex gap-2">
                <Show when={props.group.farIds.length > 0}>
                    <button
                        class="btn btn-xs btn-warning"
                        onClick={() => props.onSelect(props.group.farIds)}
                    >
                        Select {props.group.farIds.length} over {formatMeters(FarMeters)}
                    </button>
                </Show>
                <button
                    class="btn btn-xs"
                    onClick={() => props.onSelect(props.group.items.map(m => m.id))}
                >
                    Select Group
                </button>
            </div>
        </div>
    );
};

export default OverrideGroupHeader;
