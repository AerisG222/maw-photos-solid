import { Component, Show, createSignal } from "solid-js";

import { useAccessGroups, useApproveSignIn, useRoles } from "../../_contexts/api/access";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { describeRefusal } from "../../_contexts/api/ApiError";
import { AccessDraft, PendingSignIn } from "../../_models/Access";

import Dialog from "../../_components/overlay/Dialog";
import AccessPicker from "./AccessPicker";

interface Props {
    signIn: PendingSignIn;
    onClose: () => void;
}

// letting in somebody new, and in the same step what they are let in to
const ApproveDialog: Component<Props> = props => {
    const groups = useAccessGroups();
    const roles = useRoles();
    const approve = useApproveSignIn();

    const [draft, setDraft] = createSignal<AccessDraft>({ groups: [], roles: [] });

    // the admin role brings the group that sees everything
    const seesNothing = () =>
        draft().groups.length === 0 &&
        !(roles.data ?? []).some(r => r.isSystem && draft().roles.includes(r.id));

    const submit = () =>
        afterSuccess(
            approve.mutate({ externalId: props.signIn.externalId, ...draft() }),
            props.onClose
        );

    return (
        <Dialog
            open
            title={`Let in ${props.signIn.name}`}
            error={approve.error ? describeRefusal(approve.error) : undefined}
            onClose={props.onClose}
            actions={
                <button
                    type="button"
                    class="btn btn-sm btn-primary"
                    disabled={approve.isPending}
                    onClick={submit}
                >
                    Approve
                </button>
            }
        >
            <p class="my-3 text-sm">{props.signIn.email}</p>

            <AccessPicker
                groups={groups.data ?? []}
                roles={roles.data ?? []}
                value={draft()}
                onChange={setDraft}
            />

            <Show when={seesNothing()}>
                <p class="mt-3 text-sm text-warning">
                    Without a group the site will be empty for them.
                </p>
            </Show>
        </Dialog>
    );
};

export default ApproveDialog;
