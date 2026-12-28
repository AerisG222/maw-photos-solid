import { Component, For, Show, createSignal } from "solid-js";

import {
    useAddMember,
    useGroupMembers,
    useKnownPeople,
    useRemoveMember
} from "../../_contexts/api/sharing";
import { suspending } from "../../_contexts/api/_queryHooks";
import { describeRefusal } from "../../_contexts/api/ApiError";
import { OwnGroup, nameOf, plural } from "../../_models/Sharing";
import { Uuid } from "../../_models/Uuid";
import { formatDate } from "../../_models/utils/DateUtils";

import Loading from "../../_components/loading/Loading";
import Dialog from "../../_components/overlay/Dialog";
import QueryBoundary from "../../_components/state/QueryBoundary";
import InviteForm from "./InviteForm";
import PersonPicker from "./PersonPicker";

interface Props {
    group: OwnGroup;
    onClose: () => void;
}

/*
   Who is in a group of the reader's. The address is there to spot somebody who should not be:
   a link can be passed on, and lets in whoever opens it first.
*/
const MembersDialog: Component<Props> = props => {
    const members = suspending(useGroupMembers(() => props.group.id));
    const people = useKnownPeople();
    const add = useAddMember();
    const remove = useRemoveMember();

    // the one asked about
    const [removing, setRemoving] = createSignal<Uuid>();

    const error = () => add.error ?? remove.error;
    const isPending = () => add.isPending || remove.isPending;
    // the reader's own groups are listed with each person
    const strangers = () => (people.data ?? []).filter(p => !p.groupIds.includes(props.group.id));

    const addPerson = (userId: Uuid) => {
        remove.reset();
        // what went wrong is shown by the dialog
        add.mutate({ groupId: props.group.id, userId }).catch(() => undefined);
    };

    const removePerson = (userId: Uuid) => {
        if (removing() !== userId) {
            setRemoving(userId);

            return;
        }

        add.reset();
        setRemoving(undefined);
        remove.mutate({ groupId: props.group.id, userId }).catch(() => undefined);
    };

    return (
        <Dialog
            open
            wide
            title={props.group.name}
            error={error() ? describeRefusal(error()) : undefined}
            cancelLabel="Close"
            onClose={props.onClose}
        >
            <QueryBoundary errorTitle="Could not load who is in this group" skeleton={<Loading />}>
                <Show
                    when={members.data.length > 0}
                    fallback={<p class="my-2">Nobody is in it yet.</p>}
                >
                    <ul class="my-2 flex flex-col" aria-label={`In ${props.group.name}`}>
                        <For each={members.data} keyed={m => m.id}>
                            {member => (
                                <li class="flex items-center gap-4 border-b border-base-300 py-2 last:border-b-0">
                                    <div class="min-w-0 grow">
                                        {nameOf(member())}
                                        <span class="block text-xs text-muted">
                                            <Show when={member().email}>
                                                {member().email}
                                                {member().emailVerified ? "" : " (not verified)"}
                                                ,{" "}
                                            </Show>
                                            since {formatDate(member().added)}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        class={[
                                            "btn btn-xs",
                                            {
                                                "btn-outline": removing() !== member().id,
                                                "btn-error": removing() === member().id
                                            }
                                        ]}
                                        aria-label={`${removing() === member().id ? "Really remove" : "Remove"} ${nameOf(member())}`}
                                        disabled={isPending()}
                                        onClick={() => removePerson(member().id)}
                                    >
                                        {removing() === member().id ? "Really remove?" : "Remove"}
                                    </button>
                                </li>
                            )}
                        </For>
                    </ul>
                </Show>

                <h3 class="head3 mt-4">Add somebody who is here already</h3>
                <p class="text-sm text-muted">
                    {(props.group.categoryCount ?? 0) === 0
                        ? "Nothing is shared with this group yet."
                        : `They will see the ${plural(props.group.categoryCount ?? 0, "category", "categories")} already shared with this group.`}
                </p>
                <PersonPicker
                    label="Add to the group"
                    action="Add"
                    people={strangers()}
                    disabled={isPending()}
                    onPick={person => addPerson(person.id)}
                />

                <h3 class="head3 mt-4">Invite somebody new</h3>
                <InviteForm groupId={props.group.id} />
            </QueryBoundary>
        </Dialog>
    );
};

export default MembersDialog;
