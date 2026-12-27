import { Component, Show, createSignal } from "solid-js";

import { describeRefusal } from "../../_contexts/api/ApiError";
import { useConfirmSignIn, useOwnSignIns, useRemoveOwnSignIn } from "../../_contexts/api/signIns";
import { describeProvider } from "../../_models/Access";

import Dialog from "../overlay/Dialog";

/*
   Tells the reader that a way to sign in was added to their account, and asks
   whether it was them.

   Asked only of somebody signed in another way, one they already had: whoever
   added their own to an account that is not theirs must not be the one to
   answer. Put off, it is asked again the next time the app is opened.
*/
const SignInNotice: Component = () => {
    const signIns = useOwnSignIns();
    const confirm = useConfirmSignIn();
    const remove = useRemoveOwnSignIn();
    const [isPutOff, setIsPutOff] = createSignal(false);

    const added = () => {
        const all = signIns.data ?? [];

        return !isPutOff() && all.some(s => s.isCurrent && s.isConfirmed)
            ? all.find(s => !s.isConfirmed)
            : undefined;
    };
    const isPending = () => confirm.isPending || remove.isPending;
    const error = () => confirm.error ?? remove.error;

    const answer = (how: typeof confirm, externalId: string) => {
        confirm.reset();
        remove.reset();
        // what went wrong is shown by the dialog
        how.mutate({ externalId }).catch(() => undefined);
    };

    return (
        <Show when={added()}>
            {signIn => (
                <Dialog
                    open
                    title="Was this you?"
                    cancelLabel="Later"
                    error={error() ? describeRefusal(error()) : undefined}
                    onClose={() => setIsPutOff(true)}
                    actions={
                        <>
                            <button
                                type="button"
                                class="btn btn-sm btn-error"
                                disabled={isPending()}
                                onClick={() => answer(remove, signIn().externalId)}
                            >
                                No, remove it
                            </button>
                            <button
                                type="button"
                                class="btn btn-sm btn-primary"
                                disabled={isPending()}
                                onClick={() => answer(confirm, signIn().externalId)}
                            >
                                Yes, it is mine
                            </button>
                        </>
                    }
                >
                    <p class="my-3">
                        Another way to sign in was added to your account:{" "}
                        <strong>
                            {signIn().email} ({describeProvider(signIn().externalId)})
                        </strong>
                        .
                    </p>
                    <p class="text-sm text-muted">
                        Whoever uses it sees and does everything you can. If you do not know it,
                        remove it, and tell webmaster@mikeandwan.us.
                    </p>
                </Dialog>
            )}
        </Show>
    );
};

export default SignInNotice;
