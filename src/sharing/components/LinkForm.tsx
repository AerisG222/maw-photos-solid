import { Component, createSignal } from "solid-js";

import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { useCreateShareLink } from "../../_contexts/api/sharing";
import { fromLocalInput } from "../../_models/ShareLink";
import { Uuid } from "../../_models/Uuid";

import LinkFields, { LinkDraft } from "./LinkFields";
import Problem from "./Problem";

const EMPTY: LinkDraft = { label: "", ends: "", canJoin: false };

// makes a view only link to one category
const LinkForm: Component<{ categoryId: Uuid }> = props => {
    const create = useCreateShareLink();
    const [draft, setDraft] = createSignal(EMPTY);

    const submit = () =>
        afterSuccess(
            create.mutate({
                categoryId: props.categoryId,
                label: draft().label.trim() || null,
                expires: fromLocalInput(draft().ends),
                canJoin: draft().canJoin
            }),
            () => setDraft(EMPTY)
        );

    return (
        <div>
            <LinkFields value={draft()} onChange={setDraft} />
            <p class="text-sm text-muted">With no end date it works until you turn it off.</p>
            <button
                type="button"
                class="btn btn-sm btn-primary btn-outline mt-2"
                disabled={create.isPending}
                onClick={submit}
            >
                <span class="icon-sm icon-[ic--round-add-link]" aria-hidden="true" />
                Make a link
            </button>
            <Problem error={create.error} />
        </div>
    );
};

export default LinkForm;
