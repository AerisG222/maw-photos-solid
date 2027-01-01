import {
    Component,
    Match,
    Show,
    Switch,
    createSignal,
    onCleanup,
    onSettled,
    untrack
} from "solid-js";

import { createAssetSession } from "../_contexts/assetSession";
import { ApiError, describeError } from "../_contexts/api/ApiError";
import { queryKeys } from "../_contexts/api/_queryKeys";
import { useQuery } from "../_contexts/api/_queryHooks";
import { getSharedCategory, openViewOnlyLink } from "../_contexts/api/_shared";
import { buildKeepAccessLink } from "../auth/keepAccessToken";
import { formatDay } from "../_models/utils/DateUtils";
import { countShared } from "../_models/SharedCategory";
import { Uuid } from "../_models/Uuid";
import { readLinkToken } from "./viewOnlyLink";

import { usePageTitle } from "../_components/layout/usePageTitle";
import Loading from "../_components/loading/Loading";
import SharedPhotos from "./components/SharedPhotos";

const hasStatus = (error: unknown, status: number) =>
    error instanceof ApiError && error.status === status;

/*
   What somebody with a view only link sees, who may have no account here. An application of its
   own, beside the one that signs people in - see index.tsx - so none of that has to know about
   somebody who is nobody.

   The link is traded for a cookie that the photos load with, kept going while somebody is
   looking, just as the one for somebody signed in is.
*/
const LinkViewer: Component = () => {
    const token = readLinkToken();
    const [linkId, setLinkId] = createSignal<Uuid>();
    const [failure, setFailure] = createSignal<unknown>();

    const session = createAssetSession({
        getToken: () => Promise.resolve(token),
        createSession: async linkToken => {
            try {
                const opened = await openViewOnlyLink(linkToken);

                setLinkId(() => opened.id);
                setFailure(undefined);

                return opened.expiresInSeconds;
            } catch (err) {
                // once open, only the link being turned off is worth interrupting for
                if (!untrack(linkId) || hasStatus(err, 404)) {
                    setFailure(() => err);
                }

                throw err;
            }
        },
        onSessionEnded: () => undefined
    });

    if (token) {
        void session.start();
    }

    // another link pasted over this one changes only what is after the `#`, which loads nothing
    const onHashChange = () => window.location.reload();

    onSettled(() => {
        window.addEventListener("hashchange", onHashChange);

        return () => window.removeEventListener("hashchange", onHashChange);
    });
    onCleanup(() => void session.stop());

    const category = useQuery(() => ({
        queryKey: queryKeys.sharedCategory(linkId()),
        queryFn: () => getSharedCategory(untrack(linkId)!),
        enabled: !!linkId()
    }));

    const problem = () => {
        const error = failure() ?? category.error;

        if (!token || hasStatus(error, 404)) {
            return "This link does not work. It may have been turned off, or part of it is missing. Ask whoever sent it to you.";
        }

        // what is there already is worth more than word of a refresh that failed
        if (!error || category.data) {
            return undefined;
        }

        return hasStatus(error, 401)
            ? "Your browser did not keep the cookie these photos and videos need. Allow cookies for this site, and try again."
            : describeError(error);
    };

    usePageTitle(() => category.data?.name);

    return (
        <main class="h-dvh overflow-y-auto bg-base-100 px-4 pb-8 text-base-content">
            <Switch fallback={<Loading />}>
                <Match when={problem()}>
                    {text => (
                        <div class="mx-auto mt-24 flex max-w-130 flex-col items-center gap-4 text-center">
                            <p role="alert">{text()}</p>
                            <Show when={token}>
                                <button
                                    type="button"
                                    class="btn btn-sm btn-primary btn-outline"
                                    onClick={() => window.location.reload()}
                                >
                                    Try again
                                </button>
                            </Show>
                        </div>
                    )}
                </Match>

                <Match when={category.data}>
                    {shared => (
                        <>
                            <header class="py-6 text-center">
                                <h1 class="text-3xl font-bold">{shared().name}</h1>
                                <p class="mt-1 text-muted">
                                    {formatDay(shared().effectiveDate)}
                                    {shared().media.length > 0
                                        ? `, ${countShared(shared().media)}`
                                        : ""}
                                </p>
                                <Show when={shared().canJoin}>
                                    {/* another application, so it loads - see index.tsx */}
                                    <a
                                        class="btn btn-sm btn-primary btn-outline mt-4"
                                        href={buildKeepAccessLink(token!)}
                                    >
                                        Sign in to keep access
                                    </a>
                                </Show>
                            </header>

                            <Show
                                when={shared().media.length > 0}
                                fallback={
                                    <p class="text-center">
                                        There is nothing here yet. Try again later.
                                    </p>
                                }
                            >
                                <SharedPhotos media={shared().media} />
                            </Show>
                        </>
                    )}
                </Match>
            </Switch>
        </main>
    );
};

export default LinkViewer;
