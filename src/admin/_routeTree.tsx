import { createRoute, lazyRouteComponent, redirect } from "@tanstack/solid-router";

import {
    adminSummaryQueryOptions,
    gpsOverrideReviewQueryOptions
} from "../_contexts/api/_statsQueries";
import { requireAdmin } from "../_router/guards";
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
    beforeLoad: requireAdmin
});

const adminIndexRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "/",
    beforeLoad: () => {
        throw redirect({ to: adminDataRoute.to, replace: true });
    }
});

export const adminDataRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "data",
    loader: ({ context }) =>
        prefetch(context, (queryClient, getToken) =>
            queryClient.prefetchQuery(adminSummaryQueryOptions(getToken))
        ),
    component: lazyRouteComponent(() => import("./Data"))
});

export const adminLandmarksRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "landmarks",
    component: lazyRouteComponent(() => import("./Landmarks"))
});

export const adminGpsOverridesRoute = createRoute({
    getParentRoute: () => adminRoute,
    path: "gps-overrides",
    loader: ({ context }) =>
        prefetch(context, (queryClient, getToken) =>
            queryClient.prefetchQuery(gpsOverrideReviewQueryOptions(getToken))
        ),
    component: lazyRouteComponent(() => import("./GpsOverrides"))
});

export const adminRouteTree = adminRoute.addChildren([
    adminIndexRoute,
    adminDataRoute,
    adminLandmarksRoute,
    adminGpsOverridesRoute
]);
