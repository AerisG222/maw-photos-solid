import { Component, Match, Show, Switch, createSignal, useContext } from "solid-js";

import { AuthContext } from "../_contexts/AuthContext";
import { afterSuccess } from "../_contexts/api/afterSuccess";
import { describeRefusal } from "../_contexts/api/ApiError";
import { useCompleteSignIn, useSignInTokenOwner } from "../_contexts/api/signIns";
import { describeProvider } from "../_models/Access";
import { categoriesRoute } from "../categories/_routeTree";
import { ADD_SIGN_IN_PATH, dropSignInToken, readSignInToken } from "./signInToken";

import BrandHeader from "../_components/brand/BrandHeader";
import { usePageTitle } from "../_components/layout/usePageTitle";
import RouteLink from "../_router/RouteLink";

/*
   Adding the account the reader is signed in with to a user of the site: one set
   up for them, or their own.

   Both are named before anything happens. Whoever opened somebody else's link by
   mistake, or was sent it to be tricked into joining their account, finds out
   here.
*/
const AddSignIn: Component = () => {
    const [auth, { login }] = useContext(AuthContext);
    const complete = useCompleteSignIn();
    // once: it is dropped on success, and the page still says what happened
    const token = readSignInToken();
    const [addedTo, setAddedTo] = createSignal<string>();

    const isWaiting = () => auth.isLoggedIn && auth.accountStatus?.status === "inactive";
    const owner = useSignInTokenOwner(token, isWaiting);

    const account = () => `${auth.user?.email ?? ""} (${describeProvider(auth.user?.sub ?? "")})`;

    // comes back to this page, as whoever they then are
    const signIn = (again: boolean) => void login(ADD_SIGN_IN_PATH, { again });

    const add = (name: string) =>
        afterSuccess(complete.mutate(token!), () => {
            dropSignInToken();
            setAddedTo(name);
        });

    usePageTitle(() => "Add a Sign-in");

    return (
        <main class="px-4 text-center">
            <BrandHeader />

            <div class="mx-auto flex max-w-130 flex-col items-center gap-6">
                <Switch>
                    <Match when={addedTo()}>
                        {name => (
                            <>
                                <p>
                                    Done. From now on, {account()} signs in to {name()}'s account.
                                </p>
                                <Show when={token?.kind === "code"}>
                                    <p class="text-muted">
                                        The next time you sign in the way you did before, you will
                                        be asked to confirm that this was you.
                                    </p>
                                </Show>
                                <RouteLink
                                    link={{ to: categoriesRoute.to }}
                                    class="btn btn-primary"
                                >
                                    Go to the photos and videos
                                </RouteLink>
                            </>
                        )}
                    </Match>

                    <Match when={!token}>
                        <p>
                            There is nothing to add here. If you were sent a link, open it again in
                            this window. If that does not help, ask for a new one.
                        </p>
                    </Match>

                    <Match when={!auth.isLoggedIn}>
                        <p>
                            You have been invited to photos.mikeandwan.us! Sign in with an account
                            you will keep using, such as Google.
                        </p>
                        <button type="button" class="btn btn-primary" onClick={() => signIn(false)}>
                            Sign in
                        </button>
                    </Match>

                    <Match when={auth.accountStatus?.status === "active"}>
                        <p>
                            You are signed in as {account()}, which already belongs to somebody
                            here. Sign in with the account you want to add instead.
                        </p>
                        <button type="button" class="btn btn-primary" onClick={() => signIn(true)}>
                            Sign in with another account
                        </button>
                    </Match>

                    <Match when={owner.error}>
                        <p role="alert" class="text-error">
                            {describeRefusal(owner.error)}
                        </p>
                    </Match>

                    <Match when={owner.data}>
                        {name => (
                            <>
                                <p>
                                    Add <strong>{account()}</strong> to <strong>{name()}'s</strong>{" "}
                                    account?
                                </p>
                                <p class="text-muted">
                                    Only do this if you are {name()}. Whatever you see, write or add
                                    here will be in that account.
                                </p>

                                <Show when={complete.error}>
                                    <p role="alert" class="text-error">
                                        {describeRefusal(complete.error)}
                                    </p>
                                </Show>

                                <div class="flex flex-wrap justify-center gap-3">
                                    <button
                                        type="button"
                                        class="btn btn-primary"
                                        disabled={complete.isPending}
                                        onClick={() => add(name())}
                                    >
                                        Yes, add it
                                    </button>
                                    <button
                                        type="button"
                                        class="btn btn-outline"
                                        disabled={complete.isPending}
                                        onClick={() => signIn(true)}
                                    >
                                        Use another account
                                    </button>
                                </div>
                            </>
                        )}
                    </Match>
                </Switch>
            </div>
        </main>
    );
};

export default AddSignIn;
