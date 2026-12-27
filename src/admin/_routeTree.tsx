import { createRoute, lazyRouteComponent, redirect } from "@tanstack/solid-router";

import {
    accessGroupsQueryOptions,
    accessUsersQueryOptions,
    pendingSignInsQueryOptions,
    rolesQueryOptions
} from "../_contexts/api/_accessQueries";
import { accountStatusQueryOptions } from "../_contexts/api/_configQueries";
import {
    adminSummaryQueryOptions,
    gpsOverrideReviewQueryOptions
} from "../_contexts/api/_statsQueries";
import { requireAdmin, requireAdminArea, requireUserManager } from "../_router/guards";
import { prefetch } from "../_router/prefetch";
import { rootRoute } from "../_router/rootRoute";

/*
   What an admin does for the site as a whole, rather than to the photo, place or
   category in front of them - those tools stay where the thing itself is.

   Guarded here, once, so a page added to the area is an admin's page without
   having to say so.
*/
export const adminRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "admin",
    beforeLoad: requireAdminArea
});

const adminIndexRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "/",
    // the first page that is for them; the area's own guard has already asked who they are
    beforeLoad: ({ context }) => {
        const status = context.queryClient.getQueryData(
            accountStatusQueryOptions(context.getToken).queryKey
        );

        throw redirect({
            to: status?.isAdmin ? adminDataRoute.to : adminUsersRoute.to,
            replace: true
        });
    }
});

export const adminDataRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "data",
    beforeLoad: requireAdmin,
    loader: ({ context }) =>
        prefetch(context, (queryClient, getToken) =>
            queryClient.prefetchQuery(adminSummaryQueryOptions(getToken))
        ),
    component: lazyRouteComponent(() => import("./Data"))
});

export const adminLandmarksRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "landmarks",
    beforeLoad: requireAdmin,
    component: lazyRouteComponent(() => import("./Landmarks"))
});

export const adminGpsOverridesRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "gps-overrides",
    beforeLoad: requireAdmin,
    loader: ({ context }) =>
        prefetch(context, (queryClient, getToken) =>
            queryClient.prefetchQuery(gpsOverrideReviewQueryOptions(getToken))
        ),
    component: lazyRouteComponent(() => import("./GpsOverrides"))
});

export const adminUsersRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "users",
    beforeLoad: requireUserManager,
    loader: ({ context }) =>
        prefetch(context, (queryClient, getToken) =>
            Promise.all([
                queryClient.prefetchQuery(accessUsersQueryOptions(getToken)),
                queryClient.prefetchQuery(pendingSignInsQueryOptions(getToken)),
                queryClient.prefetchQuery(accessGroupsQueryOptions(getToken)),
                queryClient.prefetchQuery(rolesQueryOptions(getToken))
            ])
        ),
    component: lazyRouteComponent(() => import("./Users"))
});

export const adminGroupsRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "groups",
    beforeLoad: requireUserManager,
    loader: ({ context }) =>
        prefetch(context, (queryClient, getToken) =>
            Promise.all([
                queryClient.prefetchQuery(accessGroupsQueryOptions(getToken)),
                queryClient.prefetchQuery(accessUsersQueryOptions(getToken))
            ])
        ),
    component: lazyRouteComponent(() => import("./Groups"))
});

export const adminRolesRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "roles",
    beforeLoad: requireUserManager,
    loader: ({ context }) =>
        prefetch(context, (queryClient, getToken) =>
            Promise.all([
                queryClient.prefetchQuery(rolesQueryOptions(getToken)),
                queryClient.prefetchQuery(accessUsersQueryOptions(getToken))
            ])
        ),
    component: lazyRouteComponent(() => import("./Roles"))
});

export const adminRouteTree = adminRoute.addChildren([
    adminIndexRoute,
    adminDataRoute,
    adminLandmarksRoute,
    adminGpsOverridesRoute,
    adminUsersRoute,
    adminGroupsRoute,
    adminRolesRoute
]);
