import { useContext } from "solid-js";
import { render } from "@solidjs/web";
import { QueryClientProvider } from "@tanstack/solid-query";
import { RouterProvider } from "@tanstack/solid-router";

import { AuthProvider, AuthContext } from "./_contexts/AuthContext";
import { CategoryMarksProvider } from "./_contexts/CategoryMarksContext";
import { createAppQueryClient } from "./_contexts/api/queryClient";
import { createAppRouter } from "./_router/router";

import AppErrorBoundary from "./_components/error/AppErrorBoundary";
import { takeInvitationLink } from "./auth/invitationToken";
import { takeKeepAccessLink } from "./auth/keepAccessToken";
import { takeSignInLink } from "./auth/signInToken";
import { installCensus } from "./_dev/census";
import LinkViewer from "./link-viewer/LinkViewer";
import { isViewOnlyLink } from "./link-viewer/viewOnlyLink";
import { installMapsLoader } from "./_media/_mapsLoader";

// self-hosted webfonts - no render-blocking request to fonts.googleapis.com
import "@fontsource-variable/nunito-sans";
import "@fontsource/tangerine/400.css";

import "./index.css";

// before anything renders - see census.ts
if (import.meta.env.DEV) {
    installCensus();
}

installMapsLoader();
takeSignInLink();
takeInvitationLink();
takeKeepAccessLink();

const queryClient = createAppQueryClient();

/*
   Made inside AuthProvider, which renders nothing until sign-in has settled -
   so the router starts from the address sign-in left behind, and its loaders
   and guards can ask for a token from the very first navigation.
*/
const AppRouter = () => {
    const [auth, { getToken, login }] = useContext(AuthContext);
    const router = createAppRouter({
        queryClient,
        getToken,
        isLoggedIn: () => auth.isLoggedIn,
        login
    });

    return <RouterProvider router={router} />;
};

const SignedInApp = () => (
    <AuthProvider>
        <CategoryMarksProvider>
            <AppRouter />
        </CategoryMarksProvider>
    </AuthProvider>
);

render(
    () => (
        // outermost net: the page-level boundary lives inside the provider tree,
        // so it cannot catch a provider itself failing to initialize
        // sign-in runs once, as the page loads, so trying it again is loading again
        <AppErrorBoundary
            title="MaW Photos could not start"
            onRetry={() => window.location.reload()}
        >
            {/* outside sign-in, so the account it signs in to is a query like any other */}
            <QueryClientProvider client={queryClient}>
                {/* settled as the page loads: neither leads to the other without loading again */}
                {isViewOnlyLink() ? <LinkViewer /> : <SignedInApp />}
            </QueryClientProvider>
        </AppErrorBoundary>
    ),
    document.getElementById("root")!
);
