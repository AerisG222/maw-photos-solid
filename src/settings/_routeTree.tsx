import { createRoute, lazyRouteComponent, redirect } from "@tanstack/solid-router";

import { accountStatusQueryOptions } from "../_contexts/api/_configQueries";
import { rootRoute } from "../_router/rootRoute";

// a group with no screen of its own - each page is one setting area
export const settingsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "settings"
});

// opens on the category settings, the ones most people come for
const settingsIndexRoute = createRoute({
    getParentRoute: () => settingsRoute,
    path: "/",
    beforeLoad: () => {
        throw redirect({ to: settingsCategoriesRoute.to, replace: true });
    }
});

export const settingsAppearanceRoute = createRoute({
    getParentRoute: () => settingsRoute,
    path: "appearance",
    component: lazyRouteComponent(() => import("./Appearance"))
});

// these settings moved to the areas they affect; an old bookmark still lands somewhere
const settingsBrowsingRedirectRoute = createRoute({
    getParentRoute: () => settingsRoute,
    path: "browsing",
    beforeLoad: () => {
        throw redirect({ to: settingsCategoriesRoute.to, replace: true });
    }
});

export const settingsCategoriesRoute = createRoute({
    getParentRoute: () => settingsRoute,
    path: "categories",
    component: lazyRouteComponent(() => import("./Categories"))
});

export const settingsMediaRoute = createRoute({
    getParentRoute: () => settingsRoute,
    path: "media",
    component: lazyRouteComponent(() => import("./Media"))
});

export const settingsPeopleRoute = createRoute({
    getParentRoute: () => settingsRoute,
    path: "people",
    component: lazyRouteComponent(() => import("./People"))
});

export const settingsPlacesRoute = createRoute({
    getParentRoute: () => settingsRoute,
    path: "places",
    component: lazyRouteComponent(() => import("./Places"))
});

/*
   The landmark type review - an admin's page, guarded the way category bulk
   edit is: decided before the page loads, so a non-admin following a link is
   sent on to the category settings rather than seeing it flash.
*/
export const settingsLandmarksRoute = createRoute({
    getParentRoute: () => settingsRoute,
    path: "landmarks",
    beforeLoad: async ({ context }) => {
        const status = context.isLoggedIn()
            ? await context.queryClient
                  .ensureQueryData(accountStatusQueryOptions(context.getToken))
                  .catch(() => undefined)
            : undefined;

        if (!status?.isAdmin) {
            throw redirect({ to: settingsCategoriesRoute.to, replace: true });
        }
    },
    component: lazyRouteComponent(() => import("./Landmarks"))
});

export const settingsSearchRoute = createRoute({
    getParentRoute: () => settingsRoute,
    path: "search",
    component: lazyRouteComponent(() => import("./Search"))
});

export const settingsShortcutsRoute = createRoute({
    getParentRoute: () => settingsRoute,
    path: "shortcuts",
    component: lazyRouteComponent(() => import("./Shortcuts"))
});

export const settingsRouteTree = settingsRoute.addChildren([
    settingsIndexRoute,
    settingsAppearanceRoute,
    settingsBrowsingRedirectRoute,
    settingsCategoriesRoute,
    settingsLandmarksRoute,
    settingsMediaRoute,
    settingsPeopleRoute,
    settingsPlacesRoute,
    settingsSearchRoute,
    settingsShortcutsRoute
]);
