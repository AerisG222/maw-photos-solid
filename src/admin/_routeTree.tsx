import { createRoute, lazyRouteComponent, redirect } from "@tanstack/solid-router";

import {
    accessGroupsQueryOptions,
    accessUsersQueryOptions,
    pendingSignInsQueryOptions,
    rolesQueryOptions
} from "../_contexts/api/_accessQueries";
import { accountStatusQueryOptions } from "../_contexts/api/_configQueries";
import { processingStatusQueryOptions } from "../_contexts/api/_processingQueries";
import {
    adminSummaryQueryOptions,
    gpsOverrideReviewQueryOptions
} from "../_contexts/api/_statsQueries";
import { AccountStatus, canEditGps, canEditPlaces } from "../_models/AccountStatus";
import {
    requireAdmin,
    requireAdminArea,
    requireGpsEditor,
    requirePlaceEditor,
    requireUserManager
} from "../_router/guards";
import { prefetch } from "../_router/prefetch";
import { rootRoute } from "../_router/rootRoute";

/*
   What an admin does for the site as a whole, rather than to the photo, place or
   category in front of them - those tools stay where the thing itself is.

   Guarded here for the area, and on each page for whoever that page is for: a
   page added needs a guard of its own.
*/
export const adminRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "admin",
    beforeLoad: requireAdminArea
});

// in the order the toolbar has them
const firstPage = (status: AccountStatus | undefined) => {
    if (status?.isAdmin) {
        return adminDataRoute.to;
    }

    if (canEditPlaces(status)) {
        return adminLandmarksRoute.to;
    }

    return canEditGps(status) ? adminGpsOverridesRoute.to : adminUsersRoute.to;
};

const adminIndexRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "/",
    // the first page that is for them; the area's own guard has already asked who they are
    beforeLoad: ({ context }) => {
        const status = context.queryClient.getQueryData(
            accountStatusQueryOptions(context.getToken).queryKey
        );

        throw redirect({
            to: firstPage(status),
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

export const adminProcessingRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "processing",
    beforeLoad: requireAdmin,
    loader: ({ context }) =>
        prefetch(context, (queryClient, getToken) =>
            queryClient.prefetchQuery(processingStatusQueryOptions(getToken))
        ),
    component: lazyRouteComponent(() => import("./Processing"))
});

export const adminLandmarksRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "landmarks",
    beforeLoad: requirePlaceEditor,
    component: lazyRouteComponent(() => import("./Landmarks"))
});

export const adminGpsOverridesRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "gps-overrides",
    beforeLoad: requireGpsEditor,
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
    adminProcessingRoute,
    adminLandmarksRoute,
    adminGpsOverridesRoute,
    adminUsersRoute,
    adminGroupsRoute,
    adminRolesRoute
]);
