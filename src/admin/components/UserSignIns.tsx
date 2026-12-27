import { Component, For, Show, createSignal } from "solid-js";

import { useCreateSignInLink, useRemoveSignIn } from "../../_contexts/api/access";
import { describeRefusal } from "../../_contexts/api/ApiError";
import { AccessUser, SignInLink, describeProvider } from "../../_models/Access";
import { buildSignInLink } from "../../auth/signInToken";

import { formatDate, formatMoment } from "./_dates";

interface Props {
    user: AccessUser;
}

/*
   How somebody signs in, and helping them to: a link, for one set up ahead of
   time or who can no longer get in. It is shown once - the API keeps only
   enough to recognize it - and the browser sends it nowhere, so passing it on is
   up to the reader.
*/
const UserSignIns: Component<Props> = props => {
    const createLink = useCreateSignInLink();
    const remove = useRemoveSignIn();

    const [link, setLink] = createSignal<SignInLink>();
    // the one asked about: they may have no other way in
    const [removing, setRemoving] = createSignal<string>();
    // what was copied last: the link, or a sign-in's id
    const [copied, setCopied] = createSignal<string>();

    const isPending = () => createLink.isPending || remove.isPending;
    const error = () => createLink.error ?? remove.error;
    const isNew = () => props.user.signIns.length === 0;

    const makeLink = () => {
        remove.reset();
        setCopied(undefined);
        createLink.mutate(props.user.id).then(
            made => setLink(made),
            // what went wrong is shown below
            () => undefined
        );
    };

    const removeSignIn = (externalId: string) => {
        if (removing() !== externalId) {
            setRemoving(externalId);

            return;
        }

        createLink.reset();
        setRemoving(undefined);
        remove.mutate({ id: props.user.id, externalId }).catch(() => undefined);
    };

    const copy = (text: string) => {
        // refused, the field is there to copy from
        navigator.clipboard.writeText(text).then(
            () => setCopied(text),
            () => undefined
        );
    };

    return (
        <section aria-label="Signs in with">
            <h3 class="head3">Signs in with</h3>
            <ul class="flex flex-col gap-2 text-sm">
                <For
                    each={props.user.signIns}
                    keyed={s => s.externalId}
                    fallback={
                        <li class="text-muted">
                            Nothing yet. They need a sign-in link before they can get in.
                        </li>
                    }
                >
                    {signIn => (
                        <li class="flex flex-wrap items-center gap-2">
                            <div class="min-w-60 flex-1">
                                <p>
                                    {signIn().email}
                                    {signIn().emailVerified ? "" : " (not verified)"}, with{" "}
                                    {describeProvider(signIn().externalId)}, since{" "}
                                    {formatDate(signIn().created)}
                                </p>
                                <p class="text-muted">
                                    {signIn().name} -{" "}
                                    {/* what the provider's own records know it by */}
                                    <code class="break-all">{signIn().externalId}</code>{" "}
                                    <button
                                        type="button"
                                        class="btn btn-xs btn-ghost"
                                        aria-label={`Copy the id of ${signIn().email}, with ${describeProvider(signIn().externalId)}`}
                                        onClick={() => copy(signIn().externalId)}
                                    >
                                        {copied() === signIn().externalId ? "Copied" : "Copy"}
                                    </button>
                                </p>
                                <Show when={signIn().isConfirmed === false}>
                                    <p class="text-warning">
                                        Added later, and not yet confirmed by them as their own.
                                    </p>
                                </Show>
                            </div>
                            <Show when={props.user.canManage}>
                                <button
                                    type="button"
                                    class={[
                                        "btn btn-xs",
                                        {
                                            "btn-outline": removing() !== signIn().externalId,
                                            "btn-error": removing() === signIn().externalId
                                        }
                                    ]}
                                    aria-label={`${removing() === signIn().externalId ? "Really remove" : "Remove"} ${signIn().email}, with ${describeProvider(signIn().externalId)}`}
                                    disabled={isPending()}
                                    onClick={() => removeSignIn(signIn().externalId)}
                                >
                                    {removing() === signIn().externalId
                                        ? "Really remove?"
                                        : "Remove"}
                                </button>
                            </Show>
                        </li>
                    )}
                </For>
            </ul>

            <Show when={props.user.canManage && !props.user.disabledAt}>
                <div class="mt-2 flex flex-wrap items-center gap-3">
                    <button
                        type="button"
                        class={["btn btn-sm", { "btn-outline": !isNew(), "btn-primary": isNew() }]}
                        disabled={isPending()}
                        onClick={makeLink}
                    >
                        Make a sign-in link
                    </button>
                    <p class="min-w-60 flex-1 text-sm text-muted">
                        {isNew()
                            ? "Whoever opens it first becomes this user, so send it only to them."
                            : "For somebody who can no longer sign in. Whoever opens it becomes this user, so first make sure, by some other means than email, that it is them who is asking."}
                    </p>
                </div>
            </Show>

            <Show when={link()}>
                {link => (
                    <div class="mt-3">
                        <div class="flex gap-2">
                            <input
                                type="text"
                                readonly
                                class="input input-sm grow"
                                aria-label="Sign-in link"
                                value={buildSignInLink(link().token)}
                                onFocus={evt => evt.currentTarget.select()}
                            />
                            <button
                                type="button"
                                class="btn btn-sm btn-outline"
                                onClick={() => copy(buildSignInLink(link().token))}
                            >
                                {copied() === buildSignInLink(link().token) ? "Copied" : "Copy"}
                            </button>
                        </div>
                        <p class="mt-1 text-sm text-muted">
                            Works once, until {formatMoment(link().expires)}. It is not shown again;
                            making another ends this one.
                        </p>
                    </div>
                )}
            </Show>

            <Show when={error()}>
                <p role="alert" class="mt-2 text-sm text-error">
                    {describeRefusal(error())}
                </p>
            </Show>
        </section>
    );
};

export default UserSignIns;
