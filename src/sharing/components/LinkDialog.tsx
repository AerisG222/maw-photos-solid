import { Component, createSignal, untrack } from "solid-js";

import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { useUpdateShareLink } from "../../_contexts/api/sharing";
import { ShareLink, fromLocalInput, toLocalInput } from "../../_models/ShareLink";

import Dialog from "../../_components/overlay/Dialog";
import LinkFields, { LinkDraft } from "./LinkFields";
import { explain } from "./_explain";

// who a view only link is for, and when it ends
const LinkDialog: Component<{ link: ShareLink; onClose: () => void }> = props => {
    const update = useUpdateShareLink();
    const [draft, setDraft] = createSignal<LinkDraft>({
        label: untrack(() => props.link.label ?? ""),
        ends: toLocalInput(untrack(() => props.link.expires)),
        canJoin: untrack(() => props.link.canJoin)
    });

    const close = () => props.onClose();

    const save = () =>
        afterSuccess(
            update.mutate({
                id: props.link.id,
                label: draft().label.trim() || null,
                expires: fromLocalInput(draft().ends, props.link.expires),
                canJoin: draft().canJoin
            }),
            close
        );

    return (
        <Dialog
            open
            title="Change Link"
            error={update.error ? explain(update.error) : undefined}
            onClose={props.onClose}
            actions={
                <button
                    type="button"
                    class="btn btn-sm btn-primary"
                    disabled={update.isPending}
                    onClick={save}
                >
                    Save
                </button>
            }
        >
            <LinkFields value={draft()} onChange={setDraft} />
            <p class="text-sm text-muted">
                The link itself stays the same, so nobody needs a new one. Clear the date to have it
                work until you turn it off. Those who have joined stay, whatever you change here.
            </p>
        </Dialog>
    );
};

export default LinkDialog;
