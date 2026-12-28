import { Component, For, Show, createSignal } from "solid-js";

import { usePendingSignIns, useRejectSignIn, useAccessUsers } from "../../_contexts/api/access";
import { suspending } from "../../_contexts/api/_queryHooks";
import { describeRefusal } from "../../_contexts/api/ApiError";
import { PendingSignIn, describeProvider } from "../../_models/Access";

import ApproveDialog from "./ApproveDialog";
import AttachDialog from "./AttachDialog";
import Section from "../../_components/layout/Section";
import { formatDate } from "../../_models/utils/DateUtils";

// what is being done about which one
interface Deciding {
    signIn: PendingSignIn;
    how: "approve" | "attach";
}

/*
   Everybody who signed in and has not been let in. Those turned away are kept
   out of sight but within reach, since it can be undone.
*/
const PendingSignIns: Component = () => {
    const pending = suspending(usePendingSignIns());
    const users = suspending(useAccessUsers());
    const reject = useRejectSignIn();

    const [deciding, setDeciding] = createSignal<Deciding>();
    const [showRejected, setShowRejected] = createSignal(false);

    const waiting = () => (pending.data ?? []).filter(p => !p.rejectedAt);
    const rejected = () => (pending.data ?? []).filter(p => p.rejectedAt);
    const shown = () => (showRejected() ? [...waiting(), ...rejected()] : waiting());

    const sameEmail = (signIn: PendingSignIn) =>
        (users.data ?? []).find(u => u.id === signIn.emailUserId);

    return (
        <Section title={`Waiting to be let in (${waiting().length})`}>
            <Show
                when={shown().length > 0}
                fallback={<p class="text-sm text-muted">Nobody is waiting.</p>}
            >
                <ul class="flex flex-col" aria-label="Waiting to be let in">
                    <For each={shown()} keyed={p => p.externalId}>
                        {signIn => (
                            <li class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-base-300 py-2 last:border-b-0">
                                <div class="min-w-0 grow">
                                    {signIn().name}
                                    <Show when={signIn().rejectedAt}>
                                        <span class="badge badge-sm ml-2">turned away</span>
                                    </Show>
                                    <span class="block text-xs text-muted">
                                        {signIn().email}
                                        {signIn().emailVerified ? "" : " (not verified)"}, with{" "}
                                        {describeProvider(signIn().externalId)}, first seen{" "}
                                        {formatDate(signIn().created)}
                                    </span>
                                    <Show when={sameEmail(signIn())}>
                                        {user => (
                                            <span class="block text-xs text-warning">
                                                {user().name} already has this email address. Check
                                                with them before adding this to their account: it
                                                may be somebody else.
                                            </span>
                                        )}
                                    </Show>
                                </div>

                                <div class="flex shrink-0 gap-2">
                                    <Show when={!sameEmail(signIn())}>
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-primary btn-outline"
                                            aria-label={`Approve ${signIn().name}`}
                                            onClick={() =>
                                                setDeciding({ signIn: signIn(), how: "approve" })
                                            }
                                        >
                                            Approve
                                        </button>
                                    </Show>
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline"
                                        aria-label={`Add ${signIn().name} to an existing user`}
                                        onClick={() =>
                                            setDeciding({ signIn: signIn(), how: "attach" })
                                        }
                                    >
                                        Existing user
                                    </button>
                                    <Show when={!signIn().rejectedAt}>
                                        <button
                                            type="button"
                                            class="btn btn-sm btn-outline"
                                            aria-label={`Turn away ${signIn().name}`}
                                            disabled={reject.isPending}
                                            onClick={() => {
                                                // what went wrong is shown below
                                                reject
                                                    .mutate(signIn().externalId)
                                                    .catch(() => undefined);
                                            }}
                                        >
                                            Turn away
                                        </button>
                                    </Show>
                                </div>
                            </li>
                        )}
                    </For>
                </ul>
            </Show>

            <Show when={reject.error}>
                <p role="alert" class="text-sm text-error">
                    {describeRefusal(reject.error)}
                </p>
            </Show>

            <Show when={rejected().length > 0}>
                <button
                    type="button"
                    class="link mt-1 text-sm"
                    onClick={() => setShowRejected(shown => !shown)}
                >
                    {showRejected()
                        ? "Hide those turned away"
                        : `Show those turned away (${rejected().length})`}
                </button>
            </Show>

            <Show when={deciding()} keyed>
                {({ signIn, how }) =>
                    how === "approve" ? (
                        <ApproveDialog signIn={signIn} onClose={() => setDeciding(undefined)} />
                    ) : (
                        <AttachDialog signIn={signIn} onClose={() => setDeciding(undefined)} />
                    )
                }
            </Show>
        </Section>
    );
};

export default PendingSignIns;
