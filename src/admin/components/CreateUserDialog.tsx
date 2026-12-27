import { Component, Show, createSignal } from "solid-js";

import { useAccessGroups, useCreateUser, useRoles } from "../../_contexts/api/access";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { describeRefusal } from "../../_contexts/api/ApiError";
import { AccessDraft } from "../../_models/Access";
import { Uuid } from "../../_models/Uuid";

import Dialog from "../../_components/overlay/Dialog";
import AccessPicker from "./AccessPicker";

const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;

interface Props {
    onCreated: (id: Uuid) => void;
    onClose: () => void;
}

/*
   Setting somebody up before they have signed in. The address is only to tell
   people apart and to write to: whatever account they use with their link is
   the one that gets in.
*/
const CreateUserDialog: Component<Props> = props => {
    const groups = useAccessGroups();
    const roles = useRoles();
    const create = useCreateUser();

    const [name, setName] = createSignal("");
    const [email, setEmail] = createSignal("");
    const [draft, setDraft] = createSignal<AccessDraft>({ groups: [], roles: [] });

    const canSave = () => !create.isPending && name().trim() !== "" && email().includes("@");

    const submit = () => {
        if (canSave()) {
            afterSuccess(
                create.mutate({ name: name().trim(), email: email().trim(), ...draft() }),
                props.onCreated
            );
        }
    };

    return (
        <Dialog
            open
            wide
            title="Add a User"
            error={create.error ? describeRefusal(create.error) : undefined}
            onClose={props.onClose}
            actions={
                <button
                    type="button"
                    class="btn btn-sm btn-primary"
                    disabled={!canSave()}
                    onClick={submit}
                >
                    Add
                </button>
            }
        >
            <div class="my-3 grid gap-3 sm:grid-cols-2">
                <label class="text-sm">
                    Name
                    <input
                        type="text"
                        class="input input-sm w-full"
                        maxlength={MAX_NAME_LENGTH}
                        value={name()}
                        onInput={evt => setName(evt.currentTarget.value)}
                    />
                </label>
                <label class="text-sm">
                    Email address
                    <input
                        type="email"
                        class="input input-sm w-full"
                        maxlength={MAX_EMAIL_LENGTH}
                        value={email()}
                        onInput={evt => setEmail(evt.currentTarget.value)}
                    />
                </label>
            </div>

            <AccessPicker
                groups={groups.data ?? []}
                roles={roles.data ?? []}
                value={draft()}
                onChange={setDraft}
            />

            <Show when={draft().groups.length === 0}>
                <p class="mt-3 text-sm text-muted">
                    Without a group the site will be empty for them, unless they are an admin.
                </p>
            </Show>
        </Dialog>
    );
};

export default CreateUserDialog;
