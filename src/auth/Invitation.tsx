import { Component, Match, Show, Switch, createSignal, useContext } from "solid-js";

import { AuthContext } from "../_contexts/AuthContext";
import { afterSuccess } from "../_contexts/api/afterSuccess";
import { describeRefusal } from "../_contexts/api/ApiError";
import { useAcceptInvitation, useInvitationPreview } from "../_contexts/api/sharing";
import { describeProvider } from "../_models/Access";
import { InvitationPreview } from "../_models/Sharing";
import { categoriesRoute } from "../categories/_routeTree";
import { INVITATION_PATH, dropInvitationToken, readInvitationToken } from "./invitationToken";

import BrandHeader from "../_components/brand/BrandHeader";
import { usePageTitle } from "../_components/layout/usePageTitle";
import RouteLink from "../_router/RouteLink";

/*
   Where an invitation's link leads. Who it is from comes first, before signing in, so somebody
   can tell whether to. Accepting is its own press, naming the account it will be, as the
   browser may be signed in with another one than they mean to use.
*/
const Invitation: Component = () => {
    const [auth, { login }] = useContext(AuthContext);
    const accept = useAcceptInvitation();
    // once: it is dropped on success, and the page still says what happened
    const token = readInvitationToken();
    const [accepted, setAccepted] = createSignal<InvitationPreview>();
    const preview = useInvitationPreview(token, () => !accepted());

    const account = () => `${auth.user?.email ?? ""} (${describeProvider(auth.user?.sub ?? "")})`;

    // comes back to this page, as whoever they then are
    const signIn = (again: boolean) => void login(INVITATION_PATH, { again });

    const join = (invitation: InvitationPreview) =>
        afterSuccess(accept.mutate(token!), () => {
            dropInvitationToken();
            setAccepted(invitation);
        });

    usePageTitle(() => "Invitation");

    return (
        <main class="px-4 text-center">
            <BrandHeader />

            <div class="mx-auto flex max-w-130 flex-col items-center gap-6">
                <Switch>
                    <Match when={accepted()}>
                        {invitation => (
                            <>
                                <p>Welcome! From now on, sign in as {account()}.</p>
                                <Show
                                    when={invitation().hasPhotos}
                                    fallback={
                                        <p class="text-muted">
                                            {invitation().invitedBy} has not shared anything with
                                            you yet. Their photos and videos will be here once they
                                            do.
                                        </p>
                                    }
                                >
                                    <RouteLink
                                        link={{ to: categoriesRoute.to }}
                                        class="btn btn-primary"
                                    >
                                        Go to the photos and videos
                                    </RouteLink>
                                </Show>
                            </>
                        )}
                    </Match>

                    <Match when={!token}>
                        <p>
                            There is no invitation here. If you were sent a link, open it again in
                            this window. If that does not help, ask for a new one.
                        </p>
                    </Match>

                    <Match when={preview.error}>
                        <p role="alert" class="text-error">
                            {describeRefusal(preview.error)}
                        </p>
                        <p class="text-muted">
                            If you have used it already, just{" "}
                            <RouteLink link={{ to: categoriesRoute.to }} class="link">
                                go to the photos and videos
                            </RouteLink>
                            .
                        </p>
                    </Match>

                    <Match when={preview.data}>
                        {invitation => (
                            <>
                                <p>
                                    <strong>{invitation().invitedBy}</strong> invited you to see
                                    their photos and videos on photos.mikeandwan.us
                                    <Show when={invitation().groupName}>
                                        {name => (
                                            <>
                                                , as part of <strong>{name()}</strong>
                                            </>
                                        )}
                                    </Show>
                                    .
                                </p>

                                <Show
                                    when={auth.isLoggedIn}
                                    fallback={
                                        <>
                                            <p class="text-muted">
                                                Sign in with an account you will keep using, such as
                                                Google.
                                                {invitation().isForOneAddress
                                                    ? " It has to be the one for the email address this was meant for."
                                                    : ""}
                                            </p>
                                            <button
                                                type="button"
                                                class="btn btn-primary"
                                                onClick={() => signIn(false)}
                                            >
                                                Sign in
                                            </button>
                                        </>
                                    }
                                >
                                    <p>
                                        You are signed in as <strong>{account()}</strong>.
                                    </p>

                                    <Show when={accept.error}>
                                        <p role="alert" class="text-error">
                                            {describeRefusal(accept.error)}
                                        </p>
                                    </Show>

                                    <div class="flex flex-wrap justify-center gap-3">
                                        <button
                                            type="button"
                                            class="btn btn-primary"
                                            disabled={accept.isPending}
                                            onClick={() => join(invitation())}
                                        >
                                            Accept
                                        </button>
                                        <button
                                            type="button"
                                            class="btn btn-outline"
                                            disabled={accept.isPending}
                                            onClick={() => signIn(true)}
                                        >
                                            Use another account
                                        </button>
                                    </div>
                                </Show>
                            </>
                        )}
                    </Match>
                </Switch>
            </div>
        </main>
    );
};

export default Invitation;
