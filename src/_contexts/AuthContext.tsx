import {
    createContext,
    createMemo,
    createSignal,
    onCleanup,
    ParentComponent,
    Show,
    createStore
} from "solid-js";
import { Auth0Client, createAuth0Client, User } from "@auth0/auth0-spa-js";

import { LOGIN_PATH, LOGOUT_PATH } from "../auth/_routeTree";
import { AccountStatus } from "../_models/AccountStatus";
import { createAssetSession as createAssetSessionCookie, deleteAssetSession } from "./api/_shared";
import { AssetSession, createAssetSession } from "./assetSession";
import { Writable } from "./_writable";
import { accountStatusQueryOptions } from "./api/_configQueries";
import { useQuery } from "./api/_queryHooks";
import Loading from "../_components/loading/Loading";

export interface AuthState {
    readonly isLoggedIn: boolean;
    readonly accountStatus: AccountStatus | undefined;
    readonly user: User | undefined;
}

// what sign-in itself holds; the account status is read from its query
type SignInState = Omit<AuthState, "accountStatus">;

const defaultAuth: SignInState = {
    isLoggedIn: false,
    user: undefined
};

export type AuthContextValue = [
    state: AuthState,
    actions: {
        // `again` asks who they are even when Auth0 would still know
        login: (returnUrl?: string, how?: { again?: boolean }) => Promise<void>;
        logout: (returnUrl?: string) => Promise<void>;
        getToken: () => Promise<string | undefined>;
        /*
           The ID token as Auth0 sent it. Only from a sign-in that was asked for
           `again` does it say when that was, and only until it is renewed - so
           ask for it soon after coming back.
        */
        getIdToken: () => Promise<string | undefined>;
    }
];

export const AuthContext = createContext<AuthContextValue>();

// inspiration: https://github.com/rturnq/solid-auth0/blob/master/src/components.tsx
export const AuthProvider: ParentComponent = props => {
    const redirectUrl = `${window.location.origin}`;
    const [state, setState] = createStore<Writable<SignInState>>(structuredClone(defaultAuth));

    let assetSession: AssetSession | undefined;

    const scopes = [
        "openid",
        "email",
        "profile",
        `${import.meta.env.VITE_AUTH0_AUDIENCE}/media:read`,
        `${import.meta.env.VITE_AUTH0_AUDIENCE}/media:write`,
        `${import.meta.env.VITE_AUTH0_AUDIENCE}/comments:read`,
        `${import.meta.env.VITE_AUTH0_AUDIENCE}/comments:write`,
        `${import.meta.env.VITE_AUTH0_AUDIENCE}/stats:read`,
        `${import.meta.env.VITE_AUTH0_AUDIENCE}/face-recognition:read`,
        // administering places: choosing the photograph that represents one, and
        // correcting a tree the geocoder derived. Reading places needs nothing
        // beyond media:read, so a caller without this simply cannot write
        `${import.meta.env.VITE_AUTH0_AUDIENCE}/location:write`,
        // letting people in, and what each may see and do. The API also asks for a
        // permission, so for nearly everybody this allows nothing
        `${import.meta.env.VITE_AUTH0_AUDIENCE}/users:manage`
    ];

    const authParams = {
        audience: import.meta.env.VITE_AUTH0_AUDIENCE,
        redirect_uri: redirectUrl,
        scope: scopes.join(" ")
    };

    const connect = async () => {
        const client = await createAuth0Client({
            domain: import.meta.env.VITE_AUTH0_DOMAIN,
            clientId: import.meta.env.VITE_AUTH0_CLIENT_ID,
            authorizationParams: authParams
        });

        const url = window.location.href;

        if (isRedirect(url)) {
            const response = await client.handleRedirectCallback(url).catch((err: unknown) => {
                /*
                   Out of the address before anything is shown: what came back is
                   good for one use, so asked again - by a reload or by Try Again
                   - it would only fail the same way.
                */
                window.history.replaceState(undefined, "", "/");

                throw err;
            });
            const returnTo = (response.appState as { returnTo?: string } | undefined)?.returnTo;

            /*
               Written straight to the address bar rather than navigated to:
               this provider sits above the router, which is only made once
               sign-in has settled - see index.tsx - and starts from wherever
               the address bar then says.
            */
            window.history.replaceState(
                undefined,
                "",
                returnTo && returnTo !== LOGIN_PATH ? returnTo : "/"
            );
        }

        const isLoggedIn = await client.isAuthenticated();

        /*
           Before the client is handed over, because this provider renders nothing
           until then: the first images the app asks for need the cookie to be there.
        */
        if (isLoggedIn) {
            assetSession = createAssetSession({
                getToken: fresh =>
                    client.getTokenSilently(fresh ? { cacheMode: "off" } : undefined),
                createSession: createAssetSessionCookie,
                onSessionEnded: () =>
                    void login(`${window.location.pathname}${window.location.search}`)
            });

            await assetSession.start();
        }

        const user = await client.getUser();

        /*
           Handed to the actions before isLoggedIn turns on: that is what enables
           the account query below, and its getToken reads this. Assigned only
           once connect() returned, the first attempt found no client, failed
           without a request, and the retry a second later held every signed-in
           load on a blank page for that second.
        */
        auth0 = client;

        setState(s => {
            s.isLoggedIn = isLoggedIn;
            s.user = user;
        });

        return client;
    };

    /*
       Sign-in is settled once, before anything else renders, so it is a plain
       promise rather than an async computation: there is nothing for it to
       track, and nothing above this provider to show while it waits. A failure
       is thrown where the client is read below, for the boundary around the
       app to show.

       The client is held twice: as a signal, for the gate below to open on, and
       as a plain variable for the actions. They want the client at the moment
       they are called - often from an effect, a page asked for as the end of a
       list comes near - and there it is not something to follow, only to use.
    */
    let auth0: Auth0Client | undefined;
    const [auth0Client, setAuth0Client] = createSignal<Auth0Client>();
    const [failure, setFailure] = createSignal<Error>();

    connect().then(
        // `auth0` is already set, inside connect() - see there
        connected => setAuth0Client(() => connected),
        (err: unknown) =>
            setFailure(() =>
                err instanceof Error ? err : new Error("Sign-in failed", { cause: err })
            )
    );

    const ready = createMemo(() => {
        const err = failure();

        if (err !== undefined) {
            throw err;
        }

        return auth0Client();
    });

    const login = async (returnUrl?: string, how?: { again?: boolean }) => {
        const destAfterLogin = returnUrl ?? window.location.pathname;

        try {
            await auth0!.loginWithRedirect({
                authorizationParams: how?.again ? { ...authParams, prompt: "login" } : authParams,
                appState: { returnTo: destAfterLogin }
            });
        } catch (err) {
            console.error(err);
        }
    };

    const logout = async (returnUrl?: string) => {
        const destAfterLogout = returnUrl ?? `${window.location.origin}${LOGOUT_PATH}`;

        await assetSession?.stop();

        // best effort: signing out must not depend on the api, and the cookie expires
        await deleteAssetSession().catch((err: unknown) => console.error(err));

        await auth0?.logout({
            clientId: import.meta.env.VITE_AUTH0_CLIENT_ID,
            logoutParams: { returnTo: destAfterLogout }
        });
    };

    const getToken = async () => await auth0?.getTokenSilently();
    const getIdToken = async () => (await auth0?.getIdTokenClaims())?.__raw;

    /*
       Who the signed-in account is, as the api answers - the same query the
       boot gate and the router's guards ask. Read from it rather than copied
       into this state from an effect, which left it a frame behind the answer.
    */
    const accountStatus = useQuery(() => ({
        ...accountStatusQueryOptions(getToken),
        enabled: state.isLoggedIn
    }));

    const auth: AuthState = {
        get isLoggedIn() {
            return state.isLoggedIn;
        },
        get user() {
            return state.user;
        },
        get accountStatus() {
            return accountStatus.data;
        }
    };

    onCleanup(() => void assetSession?.stop());

    /*
       Signing in is most of a cold start - a silent round trip to Auth0, then a
       token - so it shows the same dots the boot gate shows next, rather than a
       blank page that then grows dots.
    */
    return (
        <Show when={ready()} fallback={<Loading />}>
            <AuthContext
                value={[
                    auth,
                    {
                        login,
                        logout,
                        getToken,
                        getIdToken
                    }
                ]}
            >
                {props.children}
            </AuthContext>
        </Show>
    );
};

/*
   Back from Auth0's sign-in page, with a code or with the reason there is none.
   A refusal has to be handled as well: passed over, nobody is signed in, and
   the first guarded screen sends them straight back to be refused again.
*/
function isRedirect(url: string) {
    const params = new URL(url).searchParams;

    return params.has("state") && (params.has("code") || params.has("error"));
}
