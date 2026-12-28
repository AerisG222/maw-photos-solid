import { Component, For, Show, createSignal, untrack, useContext } from "solid-js";

import {
    useAccessUsers,
    useDeleteRole,
    usePermissions,
    useRoles,
    useSaveRole
} from "../../_contexts/api/access";
import { suspending } from "../../_contexts/api/_queryHooks";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { describeRefusal } from "../../_contexts/api/ApiError";
import { AuthContext } from "../../_contexts/AuthContext";
import { Role } from "../../_models/Access";

import ConfirmDialog from "../../_components/overlay/ConfirmDialog";
import Dialog from "../../_components/overlay/Dialog";
import Section from "../../_components/layout/Section";

const MAX_NAME_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 500;

// what each role lets somebody do, and who holds it
const RoleAdmin: Component = () => {
    const [auth] = useContext(AuthContext);
    const roles = suspending(useRoles());
    const users = suspending(useAccessUsers());
    const permissions = suspending(usePermissions());

    // a role being changed, or "new" for one being made
    const [editing, setEditing] = createSignal<Role | "new">();
    const [deleting, setDeleting] = createSignal<Role>();
    const remove = useDeleteRole();

    const isAdmin = () => !!auth.accountStatus?.isAdmin;
    const holders = (role: Role) =>
        (users.data ?? []).filter(u => u.roleIds.includes(role.id)).map(u => u.name);
    const allowed = (role: Role) =>
        (permissions.data ?? []).filter(p => role.permissions.includes(p.code)).map(p => p.label);

    const closeDelete = () => {
        remove.reset();
        setDeleting(undefined);
    };

    return (
        <div class="mx-auto mb-4 flex max-w-5xl flex-col gap-3 px-4">
            <p class="text-sm text-muted">
                A role decides what the people holding it can do, and nothing about what they can
                see. Open a user to change which roles they hold.
            </p>

            <Show when={isAdmin()}>
                <div>
                    <button
                        type="button"
                        class="btn btn-sm btn-primary btn-outline"
                        onClick={() => setEditing("new")}
                    >
                        New role
                    </button>
                </div>
            </Show>

            <For each={roles.data} keyed={r => r.id}>
                {role => (
                    <Section title={role().name}>
                        <p class="text-sm">{role().description}</p>
                        <dl class="my-2 text-sm">
                            <dt class="font-bold">Allows</dt>
                            <dd>
                                {role().isSystem
                                    ? "Everything"
                                    : allowed(role()).join(", ") || "nothing yet"}
                            </dd>
                            <dt class="mt-1 font-bold">Held by</dt>
                            <dd>{holders(role()).join(", ") || "nobody"}</dd>
                        </dl>
                        <Show when={isAdmin() && !role().isSystem}>
                            <button
                                type="button"
                                class="btn btn-xs btn-outline mr-2"
                                aria-label={`Edit ${role().name}`}
                                onClick={() => setEditing(role())}
                            >
                                Edit
                            </button>
                            <button
                                type="button"
                                class="btn btn-xs btn-outline btn-error"
                                aria-label={`Delete ${role().name}`}
                                disabled={holders(role()).length > 0}
                                title={
                                    holders(role()).length > 0
                                        ? "Somebody still holds it"
                                        : undefined
                                }
                                onClick={() => setDeleting(role())}
                            >
                                Delete
                            </button>
                        </Show>
                    </Section>
                )}
            </For>

            <Show when={editing()} keyed>
                {role => (
                    <RoleDialog
                        role={role === "new" ? undefined : role}
                        onClose={() => setEditing(undefined)}
                    />
                )}
            </Show>

            <ConfirmDialog
                open={!!deleting()}
                title="Delete Role"
                confirmLabel="Delete"
                destructive
                pending={remove.isPending}
                error={remove.error ? describeRefusal(remove.error) : undefined}
                onConfirm={() => afterSuccess(remove.mutate(deleting()!.id), closeDelete)}
                onCancel={closeDelete}
            >
                Delete {deleting()?.name}? Nobody holds it.
            </ConfirmDialog>
        </div>
    );
};

const RoleDialog: Component<{ role: Role | undefined; onClose: () => void }> = props => {
    const save = useSaveRole();
    const permissions = usePermissions();

    const [draft, setDraft] = createSignal(
        untrack(() => ({
            name: props.role?.name ?? "",
            description: props.role?.description ?? "",
            permissions: [...(props.role?.permissions ?? [])]
        }))
    );

    const submit = () =>
        afterSuccess(
            save.mutate({
                id: props.role?.id,
                name: draft().name.trim(),
                description: draft().description.trim(),
                permissions: draft().permissions
            }),
            props.onClose
        );

    return (
        <Dialog
            open
            title={props.role ? `Edit ${props.role.name}` : "New Role"}
            error={save.error ? describeRefusal(save.error) : undefined}
            onClose={props.onClose}
            actions={
                <button
                    type="button"
                    class="btn btn-sm btn-primary"
                    disabled={save.isPending || draft().name.trim() === ""}
                    onClick={submit}
                >
                    Save
                </button>
            }
        >
            <label class="mt-3 block text-sm">
                Name
                <input
                    type="text"
                    class="input input-sm w-full"
                    maxlength={MAX_NAME_LENGTH}
                    value={draft().name}
                    onInput={evt => {
                        const name = evt.currentTarget.value;
                        setDraft(d => ({ ...d, name }));
                    }}
                />
            </label>
            <label class="mt-2 block text-sm">
                Description
                <input
                    type="text"
                    class="input input-sm w-full"
                    maxlength={MAX_DESCRIPTION_LENGTH}
                    value={draft().description}
                    onInput={evt => {
                        const description = evt.currentTarget.value;
                        setDraft(d => ({ ...d, description }));
                    }}
                />
            </label>

            <fieldset class="mt-3">
                <legend class="head3">Allows</legend>
                <For each={permissions.data} keyed={p => p.code}>
                    {permission => (
                        <label class="flex items-start gap-2 py-1 text-sm">
                            <input
                                type="checkbox"
                                class="checkbox checkbox-sm"
                                aria-label={permission().label}
                                checked={draft().permissions.includes(permission().code)}
                                onChange={evt => {
                                    const { code } = permission();
                                    const on = evt.currentTarget.checked;

                                    setDraft(d => ({
                                        ...d,
                                        permissions: on
                                            ? [...d.permissions, code]
                                            : d.permissions.filter(p => p !== code)
                                    }));
                                }}
                            />
                            <span class="min-w-0">
                                {permission().label}
                                <span class="block text-xs text-muted">
                                    {permission().description}
                                </span>
                            </span>
                        </label>
                    )}
                </For>
            </fieldset>

            <Show when={props.role}>
                <p class="mt-2 text-sm text-muted">Changes this for everybody who holds it.</p>
            </Show>
        </Dialog>
    );
};

export default RoleAdmin;
