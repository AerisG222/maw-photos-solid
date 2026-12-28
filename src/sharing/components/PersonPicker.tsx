import { Component, For, Show, createSignal } from "solid-js";

import { KnownPerson, nameOf } from "../../_models/Sharing";

interface Props {
    label: string;
    // what the button does
    action: string;
    people: KnownPerson[];
    disabled: boolean;
    onPick: (person: KnownPerson) => void;
}

// one of the people the reader knows: nobody is shown everybody on the site
const PersonPicker: Component<Props> = props => {
    const [picked, setPicked] = createSignal("");

    // undefined again once they are no longer there to pick
    const person = () => props.people.find(p => p.id === picked());

    return (
        <Show
            when={props.people.length > 0}
            fallback={
                <p class="mt-2 text-sm text-muted">
                    There is nobody else you know here. Invite somebody, and they will be listed.
                </p>
            }
        >
            <div class="mt-2 flex flex-wrap gap-2">
                <select
                    class="select select-sm w-auto min-w-60"
                    aria-label={props.label}
                    value={person()?.id ?? ""}
                    onChange={evt => setPicked(evt.currentTarget.value)}
                >
                    <option value="">Choose somebody</option>
                    <For each={props.people} keyed={p => p.id}>
                        {person => <option value={person().id}>{nameOf(person())}</option>}
                    </For>
                </select>
                <button
                    type="button"
                    class="btn btn-sm btn-success btn-outline"
                    disabled={!person() || props.disabled}
                    onClick={() => props.onPick(person()!)}
                >
                    <span class="icon-sm icon-[ic--round-person-add]" aria-hidden="true" />
                    {props.action}
                </button>
            </div>
        </Show>
    );
};

export default PersonPicker;
