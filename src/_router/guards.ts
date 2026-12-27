import { ParsedLocation, redirect } from "@tanstack/solid-router";

import { accountStatusQueryOptions } from "../_contexts/api/_configQueries";
import {
    AccountStatus,
    canEditGps,
    canEditPlaces,
    canManageUsers,
    canUseAdminArea
} from "../_models/AccountStatus";
import { RouterContext } from "./rootRoute";

/*
   Signed in, or off to sign in - before the screen exists, rather than the
   screen rendering and then deciding. This was AuthGuard, a component each area
   wrapped its layout in; as a `beforeLoad` the area's queries never start for
   somebody who is about to leave for the sign-in page anyway.

   Sign-in is Auth0's page, so the browser is leaving. The promise that never
   settles keeps the router from rendering what it was refused in the meantime.
   The target is the address being navigated to, not the one being left - the
   address bar has not moved yet when this runs.
*/
export const requireLogin = async ({
    context,
    location
}: {
    context: RouterContext;
    location: ParsedLocation;
}) => {
    const token = context.isLoggedIn()
        ? await context.getToken().catch(() => undefined)
        : undefined;

    if (!token) {
        await context.login(location.href);

        return new Promise<never>(() => undefined);
    }
};

/*
   Signed in, and allowed - anybody else signed in is sent to the categories
   before the screen exists, rather than seeing it flash.

   This only keeps people out of screens that would be empty for them; the API
   decides who may do what for itself, on every request.
*/
const requireStatus =
    (allows: (status: AccountStatus | undefined) => boolean) =>
    async (route: { context: RouterContext; location: ParsedLocation }) => {
        await requireLogin(route);

        const status = await route.context.queryClient
            .ensureQueryData(accountStatusQueryOptions(route.context.getToken))
            .catch(() => undefined);

        if (!allows(status)) {
            throw redirect({ to: "/categories", replace: true });
        }
    };

export const requireAdmin = requireStatus(status => !!status?.isAdmin);

export const requireAdminArea = requireStatus(canUseAdminArea);

export const requireGpsEditor = requireStatus(canEditGps);

export const requirePlaceEditor = requireStatus(canEditPlaces);

export const requireUserManager = requireStatus(canManageUsers);
