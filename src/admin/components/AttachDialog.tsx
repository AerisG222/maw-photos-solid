import { Component, For, createSignal } from "solid-js";

import { useAccessUsers, useAttachSignIn } from "../../_contexts/api/access";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { describeRefusal } from "../../_contexts/api/ApiError";
import { PendingSignIn, describeProvider } from "../../_models/Access";
import { Uuid } from "../../_models/Uuid";

import Dialog from "../../_components/overlay/Dialog";

interface Props {
    signIn: PendingSignIn;
    onClose: () => void;
}

/*
   Giving somebody another way in to the account they have.

   Whoever holds the sign-in becomes that user, so it is spelled out, and nobody
   is chosen to begin with - not even one with the same address, which is no
   proof that they are the same person.
*/
const AttachDialog: Component<Props> = props => {
    const users = useAccessUsers();
    const attach = useAttachSignIn();

    const [userId, setUserId] = createSignal<Uuid>();

    const choices = () => (users.data ?? []).filter(u => u.canManage && !u.disabledAt);

    const submit = () => {
        const id = userId();

        if (id) {
            afterSuccess(
                attach.mutate({ externalId: props.signIn.externalId, userId: id }),
                props.onClose
            );
        }
    };

    return (
        <Dialog
            open
            title="Add to an Existing User"
            error={attach.error ? describeRefusal(attach.error) : undefined}
            onClose={props.onClose}
            actions={
                <button
                    type="button"
                    class="btn btn-sm btn-primary"
                    disabled={!userId() || attach.isPending}
                    onClick={submit}
                >
                    Add
                </button>
            }
        >
            <p class="my-3 text-sm">
                Whoever signed in as {props.signIn.email}, with{" "}
                {describeProvider(props.signIn.externalId)}, will be able to do and see everything
                the user you choose can. Ask that person first, some other way than by this email
                address.
            </p>

            <select
                class="select select-sm w-full"
                aria-label="User"
                onChange={evt => setUserId((evt.currentTarget.value || undefined) as Uuid)}
            >
                <option value="">Choose a user</option>
                <For each={choices()} keyed={u => u.id}>
                    {user => (
                        <option value={user().id}>
                            {user().name} ({user().email})
                        </option>
                    )}
                </For>
            </select>
        </Dialog>
    );
};

export default AttachDialog;
