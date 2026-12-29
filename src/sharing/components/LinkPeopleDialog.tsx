import { Component, For, Show, createSignal, useContext } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import {
    useCategorySharing,
    useLinkPeople,
    useMoveToGroup,
    useShareWithPerson
} from "../../_contexts/api/sharing";
import { suspending } from "../../_contexts/api/_queryHooks";
import { ShareLink } from "../../_models/ShareLink";
import { GroupMember, SharingGroup, isMine, nameOf } from "../../_models/Sharing";
import { Uuid } from "../../_models/Uuid";
import { formatDate } from "../../_models/utils/DateUtils";

import Loading from "../../_components/loading/Loading";
import Dialog from "../../_components/overlay/Dialog";
import QueryBoundary from "../../_components/state/QueryBoundary";
import { explain } from "./_explain";

/*
   Who joined by a view only link. Anybody who had it could, so the address is there to spot
   somebody who should not be. Those who should can be moved into a group of the reader's.
*/
const LinkPeopleDialog: Component<{ link: ShareLink; onClose: () => void }> = props => {
    const [auth] = useContext(AuthContext);
    const people = suspending(useLinkPeople(() => props.link.id));
    const sharing = suspending(useCategorySharing(() => props.link.categoryId));
    const move = useMoveToGroup();
    const share = useShareWithPerson();

    const error = () => move.error ?? share.error;
    const isPending = () => move.isPending || share.isPending;

    // only one that sees the category, or moving them there would take it from them
    const groups = () =>
        sharing.data.groups.filter(g => g.isShared && isMine(g, auth.accountStatus));

    const moveTo = (userId: Uuid, groupId: Uuid) => {
        share.reset();
        // what went wrong is shown by the dialog
        move.mutate({ categoryId: props.link.categoryId, userId, groupId }).catch(() => undefined);
    };

    const remove = (userId: Uuid) => {
        move.reset();
        share.mutate({ id: props.link.categoryId, userId, share: false }).catch(() => undefined);
    };

    return (
        <Dialog
            open
            wide
            title="People Who Joined"
            error={error() ? explain(error()) : undefined}
            cancelLabel="Close"
            onClose={props.onClose}
        >
            <QueryBoundary errorTitle="Could not load who joined" skeleton={<Loading />}>
                <Show
                    when={people.data.length > 0}
                    fallback={<p class="my-2">Nobody is left here.</p>}
                >
                    <p class="my-2 text-sm text-muted">
                        {groups().length > 0
                            ? "Move somebody into a group of yours, and they see everything you share with it."
                            : `To move somebody into a group of yours, share ${props.link.categoryName} with the group first.`}{" "}
                        Somebody you remove can not join by this link again.
                    </p>
                    <ul class="my-2 flex flex-col" aria-label="People who joined">
                        <For each={people.data} keyed={p => p.id}>
                            {person => (
                                <Person
                                    person={person()}
                                    groups={groups()}
                                    disabled={isPending()}
                                    onMove={groupId => moveTo(person().id, groupId)}
                                    onRemove={() => remove(person().id)}
                                />
                            )}
                        </For>
                    </ul>
                </Show>
            </QueryBoundary>
        </Dialog>
    );
};

const Person: Component<{
    person: GroupMember;
    groups: SharingGroup[];
    disabled: boolean;
    onMove: (groupId: Uuid) => void;
    onRemove: () => void;
}> = props => {
    const [isSure, setIsSure] = createSignal(false);

    const remove = () => {
        if (isSure()) {
            props.onRemove();
        }

        setIsSure(!isSure());
    };

    return (
        <li class="flex flex-wrap items-center gap-2 border-b border-base-300 py-2 last:border-b-0">
            <div class="min-w-48 grow">
                {nameOf(props.person)}
                <span class="block text-xs text-muted">
                    <Show when={props.person.email}>
                        {props.person.email}
                        {props.person.emailVerified ? "" : " (not verified)"},{" "}
                    </Show>
                    since {formatDate(props.person.added)}
                </span>
            </div>
            <Show when={props.groups.length > 0}>
                <select
                    class="select select-xs w-auto"
                    aria-label={`Move ${nameOf(props.person)} to a group`}
                    disabled={props.disabled}
                    value=""
                    onChange={evt => {
                        const group = props.groups.find(g => g.id === evt.currentTarget.value);

                        if (group) {
                            props.onMove(group.id);
                        }
                    }}
                >
                    <option value="">Move to...</option>
                    <For each={props.groups} keyed={g => g.id}>
                        {group => <option value={group().id}>{group().name}</option>}
                    </For>
                </select>
            </Show>
            <button
                type="button"
                class={["btn btn-xs", { "btn-outline": !isSure(), "btn-error": isSure() }]}
                aria-label={`${isSure() ? "Really remove" : "Remove"} ${nameOf(props.person)}`}
                disabled={props.disabled}
                onClick={remove}
            >
                {isSure() ? "Really remove?" : "Remove"}
            </button>
        </li>
    );
};

export default LinkPeopleDialog;
