import { Component, For, Show, createSignal, useContext } from "solid-js";

import { settingsSignInsRoute } from "../_routeTree";
import { AuthContext } from "../../_contexts/AuthContext";
import { suspending } from "../../_contexts/api/_queryHooks";
import { afterSuccess } from "../../_contexts/api/afterSuccess";
import { describeRefusal } from "../../_contexts/api/ApiError";
import {
    useConfirmSignIn,
    useOwnSignIns,
    useRemoveOwnSignIn,
    useStartAddingSignIn
} from "../../_contexts/api/signIns";
import { OwnSignIn, describeProvider } from "../../_models/Access";
import { ADD_SIGN_IN_PATH, keepSignInToken } from "../../auth/signInToken";

import ConfirmDialog from "../../_components/overlay/ConfirmDialog";
import Panel from "./Panel";

interface Props {
    // back from doing so, to go on with adding another
    hasSignedInAgain: boolean;
}

const describe = (signIn: OwnSignIn) => `${signIn.email} (${describeProvider(signIn.externalId)})`;

/*
   The reader's own ways to sign in, and adding another.

   Adding is three visits to the sign-in page's side of things: again as who they
   are, so that nobody finding this open can add an account of their own; then as
   the account to add; and AddSignIn, which names both and asks.
*/
const SignInPanel: Component<Props> = props => {
    const [, { login }] = useContext(AuthContext);
    const signIns = suspending(useOwnSignIns());
    const start = useStartAddingSignIn();
    const confirm = useConfirmSignIn();
    const remove = useRemoveOwnSignIn();

    const [removing, setRemoving] = createSignal<OwnSignIn>();

    const all = () => signIns.data ?? [];
    // one that is not confirmed may not touch the others
    const isTrusted = () => all().some(s => s.isCurrent && s.isConfirmed);
    const isRefused = () => !!start.error;
    const isReady = () => props.hasSignedInAgain && !isRefused();

    const signInAgain = () => void login(`${settingsSignInsRoute.to}?add=true`, { again: true });

    const addAnother = () =>
        afterSuccess(start.mutate(), code => {
            keepSignInToken({ kind: "code", token: code });
            void login(ADD_SIGN_IN_PATH, { again: true });
        });

    const closeRemove = () => {
        remove.reset();
        setRemoving(undefined);
    };

    return (
        <>
            <Panel title="You can sign in with">
                <ul class="flex flex-col" aria-label="You can sign in with">
                    <For each={all()} keyed={s => s.externalId}>
                        {signIn => (
                            <li class="flex flex-wrap items-center gap-2 border-b border-base-300 py-2 last:border-b-0">
                                <span class="min-w-0 grow break-words">
                                    {describe(signIn())}
                                    <Show when={signIn().isCurrent}>
                                        <span class="badge badge-sm ml-2">now</span>
                                    </Show>
                                    <Show when={!signIn().isConfirmed}>
                                        <span class="block text-xs text-warning">
                                            Not confirmed yet
                                        </span>
                                    </Show>
                                </span>
                                <Show when={isTrusted() && !signIn().isConfirmed}>
                                    <button
                                        type="button"
                                        class="btn btn-xs btn-outline"
                                        aria-label={`Confirm ${describe(signIn())}`}
                                        disabled={confirm.isPending}
                                        onClick={() => {
                                            // what went wrong is shown below
                                            confirm
                                                .mutate({ externalId: signIn().externalId })
                                                .catch(() => undefined);
                                        }}
                                    >
                                        This is mine
                                    </button>
                                </Show>
                                <Show
                                    when={all().length > 1 && (isTrusted() || signIn().isCurrent)}
                                >
                                    <button
                                        type="button"
                                        class="btn btn-xs btn-outline"
                                        aria-label={`Remove ${describe(signIn())}`}
                                        onClick={() => setRemoving(signIn())}
                                    >
                                        Remove
                                    </button>
                                </Show>
                            </li>
                        )}
                    </For>
                </ul>

                <Show when={confirm.error}>
                    <p role="alert" class="text-sm text-error">
                        {describeRefusal(confirm.error)}
                    </p>
                </Show>
            </Panel>

            <Panel title="Add another way to sign in">
                <Show
                    when={isTrusted()}
                    fallback={
                        <p class="my-3 text-sm">
                            You are signed in with an account that was added recently. Sign in the
                            way you did before, and confirm it there first.
                        </p>
                    }
                >
                    <p class="my-3 text-sm">
                        With a second one you can still get in if you lose the first.
                    </p>
                    <Show
                        when={isReady()}
                        fallback={
                            <>
                                <p class="my-3 text-sm">
                                    First, sign in again the way you do now, so we know it is you.
                                </p>
                                <button
                                    type="button"
                                    class="btn btn-sm btn-primary"
                                    onClick={signInAgain}
                                >
                                    Sign in again
                                </button>
                            </>
                        }
                    >
                        <p class="my-3 text-sm">
                            Thank you. Now sign in with the account you want to add, within the next
                            few minutes. You will be asked before anything is changed.
                        </p>
                        <button
                            type="button"
                            class="btn btn-sm btn-primary"
                            disabled={start.isPending}
                            onClick={addAnother}
                        >
                            Sign in with the account to add
                        </button>
                    </Show>
                    <Show when={start.error}>
                        <p role="alert" class="mt-2 text-sm text-error">
                            {describeRefusal(start.error)}
                        </p>
                    </Show>
                </Show>
            </Panel>

            <Show when={removing()} keyed>
                {signIn => (
                    <ConfirmDialog
                        open
                        title="Remove this way to sign in?"
                        confirmLabel="Remove"
                        error={remove.error ? describeRefusal(remove.error) : undefined}
                        destructive
                        pending={remove.isPending}
                        onConfirm={() =>
                            afterSuccess(
                                remove.mutate({ externalId: signIn.externalId }),
                                closeRemove
                            )
                        }
                        onCancel={closeRemove}
                    >
                        {describe(signIn)} will no longer get in to your account.
                        {signIn.isCurrent ? " You are signed in with it now." : ""}
                    </ConfirmDialog>
                )}
            </Show>
        </>
    );
};

export default SignInPanel;
