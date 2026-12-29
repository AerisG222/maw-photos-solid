import { createRoute, lazyRouteComponent, redirect } from "@tanstack/solid-router";

import {
    invitationsQueryOptions,
    ownGroupsQueryOptions,
    shareLinksQueryOptions,
    submissionsQueryOptions,
    unfiledMediaQueryOptions
} from "../_contexts/api/_sharingQueries";
import { requireLogin } from "../_router/guards";
import { prefetch } from "../_router/prefetch";
import { rootRoute } from "../_router/rootRoute";

/*
   What people do with their own categories and groups, as opposed to the admin area, which is
   for the site as a whole.

   Open to everybody signed in. The API answers each with what is theirs, and that can be as
   little as a group somebody put them in, which they may leave. The navigation only offers it
   to those with something here - see useSharingArea.
*/
export const sharingRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "sharing",
    beforeLoad: requireLogin
});

const sharingIndexRoute = createRoute({
    getParentRoute: () => sharingRoute,
    path: "/",
    beforeLoad: () => {
        throw redirect({ to: sharingGroupsRoute.to, replace: true });
    }
});

export const sharingPhotosRoute = createRoute({
    getParentRoute: () => sharingRoute,
    path: "photos",
    loader: ({ context }) =>
        prefetch(context, (queryClient, getToken) =>
            Promise.all([
                queryClient.prefetchQuery(submissionsQueryOptions(getToken)),
                queryClient.prefetchQuery(unfiledMediaQueryOptions(getToken))
            ])
        ),
    component: lazyRouteComponent(() => import("./Photos"))
});

export const sharingGroupsRoute = createRoute({
    getParentRoute: () => sharingRoute,
    path: "groups",
    loader: ({ context }) =>
        prefetch(context, (queryClient, getToken) =>
            queryClient.prefetchQuery(ownGroupsQueryOptions(getToken))
        ),
    component: lazyRouteComponent(() => import("./Groups"))
});

export const sharingInvitationsRoute = createRoute({
    getParentRoute: () => sharingRoute,
    path: "invitations",
    loader: ({ context }) =>
        prefetch(context, (queryClient, getToken) =>
            queryClient.prefetchQuery(invitationsQueryOptions(getToken))
        ),
    component: lazyRouteComponent(() => import("./Invitations"))
});

export const sharingLinksRoute = createRoute({
    getParentRoute: () => sharingRoute,
    path: "links",
    loader: ({ context }) =>
        prefetch(context, (queryClient, getToken) =>
            queryClient.prefetchQuery(shareLinksQueryOptions(getToken))
        ),
    component: lazyRouteComponent(() => import("./Links"))
});

export const sharingRouteTree = sharingRoute.addChildren([
    sharingIndexRoute,
    sharingPhotosRoute,
    sharingGroupsRoute,
    sharingInvitationsRoute,
    sharingLinksRoute
]);
