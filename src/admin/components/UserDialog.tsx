import { Component, For, Show, createSignal } from "solid-js";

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
import { AccessDraft, changesToSave, describeUserEvent } from "../../_models/Access";
import { Uuid } from "../../_models/Uuid";

import Dialog from "../../_components/overlay/Dialog";
import AccessPicker from "./AccessPicker";
import UserSignIns from "./UserSignIns";
import { formatDate, formatMoment } from "../../_models/utils/DateUtils";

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

    /*
       What was ticked, once something was; until then, what is stored. Not a
       copy made on opening: somebody just added is opened before the list with
       them in it is back, and the copy said they had been given nothing.
    */
    const [draft, setDraft] = createSignal<AccessDraft>();

    const access = (): AccessDraft =>
        draft() ?? { groups: user()?.groupIds ?? [], roles: user()?.roleIds ?? [] };

    const changes = () => {
        const stored = user();

        return stored ? changesToSave(stored, access(), groups.data ?? [], roles.data ?? []) : {};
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
            // until something is changed there is nothing to cancel
            cancelLabel={isDirty() ? undefined : "Close"}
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
                            <p class="font-semibold text-error">
                                {user().isPrimaryAdmin
                                    ? "The primary admin's access can not be changed here."
                                    : "You can not change this access: it is your own, or allows more than yours does."}
                            </p>
                        </Show>

                        <Show when={user().invitedBy}>
                            {inviter => (
                                <p class="text-sm">Invited by {inviter().name}, who let them in.</p>
                            )}
                        </Show>

                        <AccessPicker
                            groups={groups.data ?? []}
                            roles={roles.data ?? []}
                            value={access()}
                            held={user().roleIds}
                            disabled={!user().canManage}
                            onChange={setDraft}
                        />

                        <UserSignIns user={user()} />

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
                                <ul class="flex max-h-60 flex-col gap-2 overflow-y-auto text-sm">
                                    <For each={history.data} keyed={e => e.id}>
                                        {event => (
                                            <li>
                                                <p>{describeUserEvent(event())}</p>
                                                <p class="text-muted">
                                                    By {event().userName},{" "}
                                                    {formatMoment(event().created)}
                                                </p>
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
