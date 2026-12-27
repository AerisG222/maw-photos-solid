import { Component, createSignal, For, Show } from "solid-js";

import { Group } from "../../_models/Group";
import { Uuid } from "../../_models/Uuid";
import { groupNames, sameGroups } from "../access/_restriction";

import Loading from "../../_components/loading/Loading";
import QueryBoundary from "../../_components/state/QueryBoundary";
import GroupPicker from "../access/GroupPicker";

interface Props {
    /*
       Every group there is, and those the category is granted to now - both
       read under the card's boundary, where the first answers wait. The
       category's are undefined when there is no category to ask about.
    */
    groups: Group[] | undefined;
    categoryGroups: Uuid[] | undefined;
    onSave: (groups: Uuid[]) => void;
    isPending: boolean;
    // what the last attempt was refused for, already in words
    messages: string[];
}

/*
   Who may see this category at all - the level a photo's restriction narrows.

   Here rather than on the category's own page because this is where an admin
   already is when deciding who sees what: the photos it holds are on screen,
   and the restrictions beside it are the ones a change here has to respect.
   Unlike the cards above it, it acts on the category, not the selection.
*/
const BulkEditCategoryAccessCard: Component<Props> = props => {
    const stored = () => props.categoryGroups ?? [];

    // what is ticked: what is stored, edited by ticking - and back to it whenever that changes, on load and after a save
    // lazy, so it is first worked out where it is first read - under the boundary
    const [selected, setSelected] = createSignal<Uuid[]>(
        prev => (props.categoryGroups ? [...props.categoryGroups] : (prev ?? [])),
        { lazy: true }
    );

    const reset = () => setSelected([...stored()]);

    const isDirty = () => !sameGroups(selected(), stored());
    const canSave = () => selected().length > 0 && isDirty() && !props.isPending;

    const save = (evt: Event) => {
        evt.preventDefault();

        props.onSave(selected());
    };

    const cancel = (evt: Event) => {
        evt.preventDefault();

        reset();
    };

    return (
        // all of it: what Save and Cancel offer is worked out from what is stored
        <QueryBoundary
            errorTitle="Could not load who this category is shared with"
            skeleton={<Loading />}
        >
            <div class="mx-4">
                <Show when={props.categoryGroups}>
                    <p class="text-sm mb-2">
                        Shared with <strong>{groupNames(stored(), props.groups).join(", ")}</strong>
                        .
                    </p>
                </Show>

                <GroupPicker
                    groups={props.groups ?? []}
                    selected={selected()}
                    onChange={setSelected}
                />

                <div class="mt-4">
                    <button
                        class={[
                            "btn btn-sm btn-primary btn-outline mr-2",
                            { "btn-disabled": !canSave() }
                        ]}
                        disabled={!canSave()}
                        onClick={save}
                    >
                        Save
                    </button>
                    <button
                        class="btn btn-sm btn-error btn-outline"
                        disabled={!isDirty()}
                        onClick={cancel}
                    >
                        Cancel
                    </button>
                </div>

                <Show when={props.messages.length > 0}>
                    <ul class="text-sm text-error mt-2">
                        <For each={props.messages}>{message => <li>{message}</li>}</For>
                    </ul>
                </Show>
            </div>
        </QueryBoundary>
    );
};

export default BulkEditCategoryAccessCard;
