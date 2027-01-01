import { Component, Match, Show, Switch, createSignal, useContext } from "solid-js";

import { AuthContext } from "../_contexts/AuthContext";
import { afterSuccess } from "../_contexts/api/afterSuccess";
import { ApiError, describeError, describeRefusal } from "../_contexts/api/ApiError";
import { useKeepAccess, useKeepAccessPreview, useLinkAccess } from "../_contexts/api/sharing";
import { describeProvider } from "../_models/Access";
import { MediaViewGrid } from "../_models/MediaView";
import { categoriesRoute } from "../categories/_routeTree";
import { categoryViewLink } from "../category/_routeTree";
import { buildViewOnlyLink } from "../link-viewer/viewOnlyLink";
import { KEEP_ACCESS_PATH, dropKeepAccessToken, readKeepAccessToken } from "./keepAccessToken";

import BrandHeader from "../_components/brand/BrandHeader";
import { usePageTitle } from "../_components/layout/usePageTitle";
import Loading from "../_components/loading/Loading";
import RouteLink from "../_router/RouteLink";

/*
   Where somebody looking through a view only link signs in to keep what it shows them. As with
   an invitation, saying yes is its own press, naming the account it will be - and what others
   will see of it. Somebody who has it already is told that instead, and taken there.
*/
const KeepAccess: Component = () => {
    const [auth, { login }] = useContext(AuthContext);
    const keep = useKeepAccess();
    // once: it is dropped on success, and the page still says what happened
    const token = readKeepAccessToken();
    const [isKept, setIsKept] = createSignal(false);
    const preview = useKeepAccessPreview(token);
    const access = useLinkAccess(token, () => auth.isLoggedIn);

    const name = () => auth.user?.name ?? auth.user?.email ?? "";
    // not only signed in: somebody the site let in before
    const isKnown = () => auth.accountStatus?.status === "active";

    // where it is, now that they see it
    const photos = () => {
        const { year, slug } = access.data ?? {};

        return year && slug
            ? categoryViewLink(MediaViewGrid, String(year), slug)
            : { to: categoriesRoute.to };
    };

    const account = () => `${auth.user?.email ?? ""} (${describeProvider(auth.user?.sub ?? "")})`;

    // comes back to this page, as whoever they then are
    const signIn = (again: boolean) => void login(KEEP_ACCESS_PATH, { again });

    const join = () =>
        afterSuccess(keep.mutate(token!), () => {
            dropKeepAccessToken();
            setIsKept(true);
        });

    usePageTitle(() => "Keep access");

    return (
        <main class="px-4 text-center">
            <BrandHeader />

            <div class="mx-auto flex max-w-130 flex-col items-center gap-6">
                <Switch>
                    <Match when={isKept()}>
                        <p>
                            Done! From now on, sign in as {account()} to see these photos and
                            videos.
                        </p>
                        <RouteLink link={photos()} class="btn btn-primary">
                            Go to the photos and videos
                        </RouteLink>
                    </Match>

                    <Match when={auth.isLoggedIn && access.data?.hasAccess}>
                        <p>Welcome back, {name()}!</p>
                        <p>
                            You already have access to{" "}
                            <strong>{preview.data?.name ?? "these photos and videos"}</strong>, so
                            there is nothing more to do. Sign in as {account()} to see them any
                            time.
                        </p>
                        <RouteLink link={photos()} class="btn btn-primary">
                            Go to the photos and videos
                        </RouteLink>
                    </Match>

                    <Match when={!token}>
                        <p>There is nothing here to keep. Open the link you were sent again.</p>
                    </Match>

                    {/* or keeping it would be offered for a moment to somebody who has it */}
                    <Match when={auth.isLoggedIn && access.isPending}>
                        <Loading />
                    </Match>

                    <Match when={preview.error}>
                        {error => (
                            <p role="alert" class="text-error">
                                {error() instanceof ApiError && (error() as ApiError).status === 404
                                    ? "This link no longer works. Ask whoever sent it to you."
                                    : describeError(error())}
                            </p>
                        )}
                    </Match>

                    <Match when={preview.data && !preview.data.canJoin}>
                        <p role="alert">
                            This link is only for looking. To keep access, ask whoever sent it to
                            you.
                        </p>
                        <BackToLink token={token!} />
                    </Match>

                    <Match when={preview.data}>
                        {shared => (
                            <>
                                <Show when={isKnown()}>
                                    <p>Welcome back, {name()}!</p>
                                </Show>
                                <p>
                                    {auth.isLoggedIn ? "Keep" : "Sign in to keep"} access to{" "}
                                    <strong>{shared().name}</strong>, even if the link stops
                                    working.
                                </p>

                                <Show
                                    when={auth.isLoggedIn}
                                    fallback={
                                        <>
                                            <p class="text-muted">
                                                Use an account you will keep using, such as Google.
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
                                        You are signed in as <strong>{account()}</strong>. Whoever
                                        looks after these photos and videos will see your name and
                                        email address.
                                    </p>

                                    <Show when={keep.error}>
                                        <p role="alert" class="text-error">
                                            {describeRefusal(keep.error)}
                                        </p>
                                    </Show>

                                    <div class="flex flex-wrap justify-center gap-3">
                                        <button
                                            type="button"
                                            class="btn btn-primary"
                                            disabled={keep.isPending}
                                            onClick={join}
                                        >
                                            Keep access
                                        </button>
                                        <button
                                            type="button"
                                            class="btn btn-outline"
                                            disabled={keep.isPending}
                                            onClick={() => signIn(true)}
                                        >
                                            Use another account
                                        </button>
                                    </div>
                                </Show>

                                <BackToLink token={token!} />
                            </>
                        )}
                    </Match>
                </Switch>
            </div>
        </main>
    );
};

// not a RouteLink, as what a link shows is outside the router - see index.tsx
const BackToLink: Component<{ token: string }> = props => (
    <a class="link text-sm" href={buildViewOnlyLink(props.token)}>
        Back to the photos and videos
    </a>
);

export default KeepAccess;
