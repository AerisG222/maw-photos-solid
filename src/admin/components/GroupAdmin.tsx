import { Component, For, Show, createSignal, untrack, useContext } from "solid-js";

import {
    useAccessGroups,
    useAccessUsers,
    useDeleteGroup,
    useSaveGroup
} from "../../_contexts/api/access";
import { suspending } from "../../_contexts/api/_queryHooks";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { describeRefusal } from "../../_contexts/api/ApiError";
import { AuthContext } from "../../_contexts/AuthContext";
import { AccessGroup } from "../../_models/Access";
import { formatCount } from "../../stats/_funcs";

import { isEnterToSubmit } from "../../_components/input/_enterToSubmit";
import ConfirmDialog from "../../_components/overlay/ConfirmDialog";
import Dialog from "../../_components/overlay/Dialog";

const MAX_NAME_LENGTH = 100;

// deleting one would hide categories from everybody, or show restricted photos to more
const isInUse = (group: AccessGroup) => group.categoryCount > 0 || group.restrictedMediaCount > 0;

/*
   The site's own groups: who can see what is shared with each. Who is in one is
   changed on the person, so there is one place to do it.
*/
const GroupAdmin: Component = () => {
    const [auth] = useContext(AuthContext);
    const groups = suspending(useAccessGroups());
    const users = suspending(useAccessUsers());

    // a group being renamed, or "new" for one being made
    const [editing, setEditing] = createSignal<AccessGroup | "new">();
    const [deleting, setDeleting] = createSignal<AccessGroup>();
    const remove = useDeleteGroup();

    const isAdmin = () => !!auth.accountStatus?.isAdmin;
    const members = (group: AccessGroup) =>
        (users.data ?? []).filter(u => u.groupIds.includes(group.id)).map(u => u.name);

    const closeDelete = () => {
        remove.reset();
        setDeleting(undefined);
    };

    return (
        <div class="mx-auto mb-4 flex max-w-5xl flex-col gap-3 px-4">
            <p class="text-sm text-muted">
                A group decides what the people in it can see: the categories shared with it, less
                any photos restricted to other groups. Open a user to change which groups they are
                in.
            </p>

            <Show when={isAdmin()}>
                <div>
                    <button
                        type="button"
                        class="btn btn-sm btn-primary btn-outline"
                        onClick={() => setEditing("new")}
                    >
                        New group
                    </button>
                </div>
            </Show>

            <div class="overflow-x-auto">
                <table class="table table-sm" aria-label="Site groups">
                    <thead>
                        <tr>
                            <th scope="col">Group</th>
                            <th scope="col">Members</th>
                            <th scope="col" class="text-right">
                                Categories
                            </th>
                            <th scope="col" class="text-right">
                                Restricted photos
                            </th>
                            <Show when={isAdmin()}>
                                <th scope="col">
                                    <span class="sr-only">Change</span>
                                </th>
                            </Show>
                        </tr>
                    </thead>
                    <tbody>
                        <For each={groups.data} keyed={g => g.id}>
                            {group => (
                                <tr>
                                    <th scope="row" class="font-normal">
                                        {group().name}
                                    </th>
                                    <td>{members(group()).join(", ") || "nobody"}</td>
                                    <td class="text-right tabular-nums">
                                        {formatCount(group().categoryCount)}
                                    </td>
                                    <td class="text-right tabular-nums">
                                        {formatCount(group().restrictedMediaCount)}
                                    </td>
                                    <Show when={isAdmin()}>
                                        <td class="text-right whitespace-nowrap">
                                            <Show
                                                when={!group().isAdmin}
                                                fallback={
                                                    <span class="text-xs text-muted">
                                                        goes with the admin role
                                                    </span>
                                                }
                                            >
                                                <button
                                                    type="button"
                                                    class="btn btn-xs btn-outline mr-2"
                                                    aria-label={`Rename ${group().name}`}
                                                    onClick={() => setEditing(group())}
                                                >
                                                    Rename
                                                </button>
                                                <button
                                                    type="button"
                                                    class="btn btn-xs btn-outline btn-error"
                                                    aria-label={`Delete ${group().name}`}
                                                    disabled={isInUse(group())}
                                                    title={
                                                        isInUse(group())
                                                            ? "Something is still shared with it or restricted to it"
                                                            : undefined
                                                    }
                                                    onClick={() => setDeleting(group())}
                                                >
                                                    Delete
                                                </button>
                                            </Show>
                                        </td>
                                    </Show>
                                </tr>
                            )}
                        </For>
                    </tbody>
                </table>
            </div>

            <Show when={editing()} keyed>
                {group => (
                    <GroupDialog
                        group={group === "new" ? undefined : group}
                        onClose={() => setEditing(undefined)}
                    />
                )}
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
                Delete {deleting()?.name}? Nothing is shared with it, so nobody loses sight of
                anything.
            </ConfirmDialog>
        </div>
    );
};

const GroupDialog: Component<{ group: AccessGroup | undefined; onClose: () => void }> = props => {
    const save = useSaveGroup();
    const [name, setName] = createSignal(untrack(() => props.group?.name ?? ""));

    const canSave = () =>
        !save.isPending && name().trim() !== "" && name().trim() !== props.group?.name;

    const submit = () => {
        if (canSave()) {
            afterSuccess(save.mutate({ id: props.group?.id, name: name().trim() }), props.onClose);
        }
    };

    return (
        <Dialog
            open
            title={props.group ? `Rename ${props.group.name}` : "New Group"}
            error={save.error ? describeRefusal(save.error) : undefined}
            onClose={props.onClose}
            actions={
                <button
                    type="button"
                    class="btn btn-sm btn-primary"
                    disabled={!canSave()}
                    onClick={submit}
                >
                    Save
                </button>
            }
        >
            <input
                type="text"
                class="input input-sm my-3 w-full"
                aria-label="Name"
                maxlength={MAX_NAME_LENGTH}
                value={name()}
                onInput={evt => setName(evt.currentTarget.value)}
                onKeyDown={evt => {
                    if (isEnterToSubmit(evt)) {
                        submit();
                    }
                }}
            />
            <Show when={props.group}>
                <p class="text-sm text-muted">
                    The publisher finds groups by name, so use the new one there from now on.
                </p>
            </Show>
        </Dialog>
    );
};

export default GroupAdmin;
