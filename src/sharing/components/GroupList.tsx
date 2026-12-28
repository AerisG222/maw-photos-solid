import { Component, For, Show, createSignal, useContext } from "solid-js";

import { AuthContext } from "../../_contexts/AuthContext";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import {
    useDeleteOwnGroup,
    useOwnGroups,
    useRemoveMember,
    useSaveOwnGroup,
    useSharingArea
} from "../../_contexts/api/sharing";
import { suspending } from "../../_contexts/api/_queryHooks";
import { describeRefusal } from "../../_contexts/api/ApiError";
import { OwnGroup, isMine, plural } from "../../_models/Sharing";
import { formatCount } from "../../stats/_funcs";

import Section from "../../_components/layout/Section";
import ConfirmDialog from "../../_components/overlay/ConfirmDialog";
import NameDialog from "../../_components/overlay/NameDialog";
import MembersDialog from "./MembersDialog";

// the groups the reader runs, and those other people put them in
const GroupList: Component = () => {
    const [auth] = useContext(AuthContext);
    const area = useSharingArea();
    const groups = suspending(useOwnGroups());
    const save = useSaveOwnGroup();
    const remove = useDeleteOwnGroup();
    const leave = useRemoveMember();

    // a group being renamed, or "new" for one being made
    const [naming, setNaming] = createSignal<OwnGroup | "new">();
    const [openId, setOpenId] = createSignal<string>();
    const [deleting, setDeleting] = createSignal<OwnGroup>();
    const [leaving, setLeaving] = createSignal<OwnGroup>();

    const own = () => groups.data.filter(g => isMine(g, auth.accountStatus));
    // not the site's, which are not for anybody to leave
    const others = () => groups.data.filter(g => g.ownerId && !isMine(g, auth.accountStatus));
    // read live, so what is done in the dialog shows in it
    const open = () => own().find(g => g.id === openId());

    const closeNaming = () => {
        save.reset();
        setNaming(undefined);
    };

    const closeDelete = () => {
        remove.reset();
        setDeleting(undefined);
    };

    const closeLeave = () => {
        leave.reset();
        setLeaving(undefined);
    };

    const leaveGroup = () => {
        const userId = auth.accountStatus?.id;
        const group = leaving();

        if (userId && group) {
            afterSuccess(leave.mutate({ groupId: group.id, userId }), closeLeave);
        }
    };

    return (
        <>
            <Show when={area.isOwner() || own().length > 0}>
                <p class="text-sm text-muted">
                    Put people in a group, and share a category with it. They can all see what is
                    shared with the group, and not who else is in it.
                </p>

                <div>
                    <button
                        type="button"
                        class="btn btn-sm btn-primary btn-outline"
                        onClick={() => setNaming("new")}
                    >
                        New group
                    </button>
                </div>

                <Show when={own().length > 0} fallback={<p>You have made no groups yet.</p>}>
                    <div class="overflow-x-auto">
                        <table class="table table-sm" aria-label="Your groups">
                            <thead>
                                <tr>
                                    <th scope="col">Group</th>
                                    <th scope="col" class="text-right">
                                        People
                                    </th>
                                    <th scope="col" class="text-right">
                                        Categories
                                    </th>
                                    <th scope="col">
                                        <span class="sr-only">Change</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                <For each={own()} keyed={g => g.id}>
                                    {group => (
                                        <tr>
                                            <th scope="row" class="font-normal">
                                                <button
                                                    type="button"
                                                    class="link text-left"
                                                    onClick={() => setOpenId(group().id)}
                                                >
                                                    {group().name}
                                                </button>
                                            </th>
                                            <td class="text-right tabular-nums">
                                                {formatCount(group().memberCount ?? 0)}
                                            </td>
                                            <td class="text-right tabular-nums">
                                                {formatCount(group().categoryCount ?? 0)}
                                            </td>
                                            <td class="text-right whitespace-nowrap">
                                                <button
                                                    type="button"
                                                    class="btn btn-xs btn-outline mr-2"
                                                    aria-label={`Rename ${group().name}`}
                                                    onClick={() => setNaming(group())}
                                                >
                                                    Rename
                                                </button>
                                                <button
                                                    type="button"
                                                    class="btn btn-xs btn-outline btn-error"
                                                    aria-label={`Delete ${group().name}`}
                                                    onClick={() => setDeleting(group())}
                                                >
                                                    Delete
                                                </button>
                                            </td>
                                        </tr>
                                    )}
                                </For>
                            </tbody>
                        </table>
                    </div>
                </Show>
            </Show>

            <Show
                when={others().length > 0}
                fallback={
                    <Show when={!area.isOwner() && own().length === 0}>
                        <p>Nobody has put you in a group of theirs.</p>
                    </Show>
                }
            >
                <Section title="Groups you are in">
                    <ul class="flex flex-col" aria-label="Groups you are in">
                        <For each={others()} keyed={g => g.id}>
                            {group => (
                                <li class="flex items-center gap-4 border-b border-base-300 py-2 last:border-b-0">
                                    <div class="min-w-0 grow">
                                        {group().name}
                                        <span class="block text-xs text-muted">
                                            {group().ownerName ?? "somebody"}'s group
                                        </span>
                                    </div>
                                    <Show when={auth.accountStatus?.id}>
                                        <button
                                            type="button"
                                            class="btn btn-xs btn-outline"
                                            aria-label={`Leave ${group().name}`}
                                            onClick={() => setLeaving(group())}
                                        >
                                            Leave
                                        </button>
                                    </Show>
                                </li>
                            )}
                        </For>
                    </ul>
                </Section>
            </Show>

            <Show when={naming()} keyed>
                {group => {
                    const current = group === "new" ? undefined : group;

                    return (
                        <NameDialog
                            title={current ? `Rename ${current.name}` : "New Group"}
                            name={current?.name}
                            isPending={save.isPending}
                            error={save.error}
                            onSave={name =>
                                afterSuccess(save.mutate({ id: current?.id, name }), closeNaming)
                            }
                            onClose={closeNaming}
                        >
                            <p class="text-sm text-muted">
                                The people in it, and anybody you invite to it, see this name.
                            </p>
                        </NameDialog>
                    );
                }}
            </Show>

            <Show when={open()}>
                {group => <MembersDialog group={group()} onClose={() => setOpenId(undefined)} />}
            </Show>

            <ConfirmDialog
                open={!!deleting()}
                title="Delete Group"
                confirmLabel="Delete"
                destructive
                pending={remove.isPending}
                error={remove.error ? describeRefusal(remove.error) : undefined}
                onConfirm={() => afterSuccess(remove.mutate(deleting()!.id), closeDelete)}
                onCancel={closeDelete}
            >
                Delete {deleting()?.name}? The{" "}
                {plural(deleting()?.memberCount ?? 0, "person", "people")} in it will no longer see
                the {plural(deleting()?.categoryCount ?? 0, "category", "categories")} shared with
                it. Links you sent to it stop working. No photos are deleted.
            </ConfirmDialog>

            <ConfirmDialog
                open={!!leaving()}
                title="Leave Group"
                confirmLabel="Leave"
                destructive
                pending={leave.isPending}
                error={leave.error ? describeRefusal(leave.error) : undefined}
                onConfirm={leaveGroup}
                onCancel={closeLeave}
            >
                Leave {leaving()?.name}? You will no longer see what is shared with it, and only{" "}
                {leaving()?.ownerName ?? "its owner"} can put you back.
            </ConfirmDialog>
        </>
    );
};

export default GroupList;
