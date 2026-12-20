import { linkOptions } from "@tanstack/solid-router";

import { RouteDisplay } from "../_models/RouteDisplay";
import { Uuid } from "../_models/Uuid";
import { placesRoute } from "./_routeTree";

// how the places area shows up in navigation - the routes are in _routeTree.tsx

export const places: RouteDisplay = {
    icon: "icon-[ic--round-place]",
    name: "Places",
    helpText: "Browse photos and videos by where in the world they were taken."
};

/*
   A level of the tree - or its root, with no id. Everything that moves around
   the tree builds its links through here - the tiles, the breadcrumb, the
   toolbar. The search is left empty on purpose, so a link never carries a
   search for the whole tree down into one level.
*/
export const placeLink = (id?: Uuid) =>
    linkOptions({
        to: placesRoute.to,
        params: { placeId: id },
        search: {}
    });
