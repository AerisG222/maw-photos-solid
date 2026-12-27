import { Component, For, Show, createSignal, untrack } from "solid-js";

import {
    useAccessGroups,
    useAccessUsers,
    useRoles,
    useSaveUserAccess,
    useSetUserDisabled,
    useUserHistory
} from "../../_contexts/api/access";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { describeRefusal } from "../../_contexts/api/ApiError";
import {
    AccessDraft,
    changesToSave,
    describeProvider,
    describeUserEvent
} from "../../_models/Access";
import { Uuid } from "../../_models/Uuid";

import Dialog from "../../_components/overlay/Dialog";
import AccessPicker from "./AccessPicker";
import { formatDate } from "./_dates";

interface Props {
    id: Uuid;
    onClose: () => void;
}

// one person: how they sign in, what they can see and do, and what was changed about them
const UserDialog: Component<Props> = props => {
    const users = useAccessUsers();
    const groups = useAccessGroups();
    const roles = useRoles();
    const history = useUserHistory(() => props.id);
    const save = useSaveUserAccess();
    const setDisabled = useSetUserDisabled();

    const user = () => users.data?.find(u => u.id === props.id);

    // as it was on opening. Made anew each time, so there is nothing to reset
    const [draft, setDraft] = createSignal<AccessDraft>(
        untrack(() => ({
            groups: [...(user()?.groupIds ?? [])],
            roles: [...(user()?.roleIds ?? [])]
        }))
    );

    const changes = () => {
        const stored = user();

        return stored ? changesToSave(stored, draft(), groups.data ?? [], roles.data ?? []) : {};
    };
    const isDirty = () => Object.keys(changes()).length > 0;
    const isPending = () => save.isPending || setDisabled.isPending;
    const error = () => save.error ?? setDisabled.error;

    const submit = () => {
        setDisabled.reset();
        afterSuccess(save.mutate({ id: props.id, changes: changes() }), props.onClose);
    };

    const toggleDisabled = () => {
        save.reset();
        setDisabled
            .mutate({ id: props.id, disabled: !user()?.disabledAt })
            // what went wrong is shown by the dialog
            .catch(() => undefined);
    };

    return (
        <Dialog
            open
            wide
            title={user()?.name ?? ""}
            error={error() ? describeRefusal(error()) : undefined}
            cancelLabel={user()?.canManage ? undefined : "Close"}
            onClose={props.onClose}
            actions={
                <Show when={user()?.canManage}>
                    <button
                        type="button"
                        class="btn btn-sm btn-primary"
                        disabled={!isDirty() || isPending()}
                        onClick={submit}
                    >
                        Save
                    </button>
                </Show>
            }
        >
            <Show when={user()}>
                {user => (
                    <div class="flex flex-col gap-4">
                        <Show when={!user().canManage}>
                            <p class="text-sm text-muted">
                                {user().isPrimaryAdmin
                                    ? "The primary admin's access can not be changed here."
                                    : "You can not change this access: it is your own, or allows more than yours does."}
                            </p>
                        </Show>

                        <AccessPicker
                            groups={groups.data ?? []}
                            roles={roles.data ?? []}
                            value={draft()}
                            held={user().roleIds}
                            disabled={!user().canManage}
                            onChange={setDraft}
                        />

                        <section aria-label="Signs in with">
                            <h3 class="head3">Signs in with</h3>
                            <ul class="text-sm">
                                <For
                                    each={user().signIns}
                                    keyed={s => s.externalId}
                                    fallback={
                                        <li class="text-muted">
                                            Nothing yet. They will be let in when they first sign in
                                            as {user().email}.
                                        </li>
                                    }
                                >
                                    {signIn => (
                                        <li>
                                            {signIn().email}, with{" "}
                                            {describeProvider(signIn().externalId)}, since{" "}
                                            {formatDate(signIn().created)}
                                        </li>
                                    )}
                                </For>
                            </ul>
                        </section>

                        <Show when={user().canManage}>
                            <section aria-label="Access to the site">
                                <h3 class="head3">Access to the site</h3>
                                <div class="flex flex-wrap items-center gap-3">
                                    <button
                                        type="button"
                                        class={[
                                            "btn btn-sm btn-outline",
                                            { "btn-error": !user().disabledAt }
                                        ]}
                                        disabled={isPending()}
                                        onClick={toggleDisabled}
                                    >
                                        {user().disabledAt ? "Enable" : "Disable"}
                                    </button>
                                    <p class="text-sm text-muted">
                                        {user().disabledAt
                                            ? `Disabled ${formatDate(user().disabledAt!)}. Enabling lets them back in with the groups and roles above.`
                                            : "Disabling shuts them out at once. Nothing they have made or been given is lost."}
                                    </p>
                                </div>
                            </section>
                        </Show>

                        <Show when={(history.data ?? []).length > 0}>
                            <section aria-label="Recent changes">
                                <h3 class="head3">Recent changes</h3>
                                <ul class="max-h-40 overflow-y-auto text-sm">
                                    <For each={history.data} keyed={e => e.id}>
                                        {event => (
                                            <li>
                                                {describeUserEvent(event())}{" "}
                                                <span class="text-muted">
                                                    - {event().userName},{" "}
                                                    {formatDate(event().created)}
                                                </span>
                                            </li>
                                        )}
                                    </For>
                                </ul>
                            </section>
                        </Show>
                    </div>
                )}
            </Show>
        </Dialog>
    );
};

export default UserDialog;
