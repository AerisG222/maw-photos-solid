import { Component, createSignal, For, Show } from "solid-js";

import { Group } from "../../_models/Group";
import { Uuid } from "../../_models/Uuid";

import Loading from "../../_components/loading/Loading";
import QueryBoundary from "../../_components/state/QueryBoundary";
import GroupPicker from "../access/GroupPicker";
import SelectionScope from "./SelectionScope";

interface Props {
    // every group there is - read under the boundary around the picker, where the first answer waits
    groups: Group[] | undefined;
    // the one ticked to begin with - undefined until the groups are known
    adminGroupId: Uuid | undefined;
    onRestrict: (groups: Uuid[]) => void;
    onClearRestriction: () => void;
    // how many photos either would touch - nothing selected, nothing to change
    selectedCount: number;
    isPending: boolean;
    // what the last attempt was refused for, already in words
    messages: string[];
}

/*
   Restricting a selection - the GPS card's counterpart for who may see them.

   The groups start with admin ticked, for the reason the inspector's card gives:
   the first thing a restriction should not do is hide the photos from the
   person setting it. Leaving it off is still allowed, and asked about.
*/
const BulkEditAccessCard: Component<Props> = props => {
    // undefined until a box is ticked or cleared
    const [chosen, setChosen] = createSignal<Uuid[]>();

    const selected = () => chosen() ?? (props.adminGroupId ? [props.adminGroupId] : []);

    const canRestrict = () => props.selectedCount > 0 && selected().length > 0 && !props.isPending;

    const restrict = (evt: Event) => {
        evt.preventDefault();

        props.onRestrict(selected());
    };

    const clearRestriction = (evt: Event) => {
        evt.preventDefault();

        props.onClearRestriction();
    };

    return (
        <div class="mx-4">
            <SelectionScope count={props.selectedCount} />

            {/* the picker alone: what restricting acts on does not wait for the groups */}
            <QueryBoundary errorTitle="Could not load the groups" skeleton={<Loading />}>
                <GroupPicker
                    groups={props.groups ?? []}
                    selected={selected()}
                    onChange={setChosen}
                />
            </QueryBoundary>

            <div class="mt-4">
                <button
                    class={[
                        "btn btn-sm btn-primary btn-outline mr-2",
                        { "btn-disabled": !canRestrict() }
                    ]}
                    disabled={!canRestrict()}
                    onClick={restrict}
                >
                    Restrict
                </button>
                <button
                    class={[
                        "btn btn-sm btn-error btn-outline",
                        { "btn-disabled": props.selectedCount === 0 }
                    ]}
                    disabled={props.selectedCount === 0 || props.isPending}
                    onClick={clearRestriction}
                >
                    Unrestrict
                </button>
            </div>

            <Show when={props.messages.length > 0}>
                <ul class="text-sm text-error mt-2">
                    <For each={props.messages}>{message => <li>{message}</li>}</For>
                </ul>
            </Show>
        </div>
    );
};

export default BulkEditAccessCard;
