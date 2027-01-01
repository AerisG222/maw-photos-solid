import { Component, createMemo, useContext } from "solid-js";
import { linkOptions } from "@tanstack/solid-router";

import {
    adminData,
    adminGpsOverrides,
    adminGroups,
    adminLandmarks,
    adminProcessing,
    adminRoles,
    adminUsers
} from "../_routes";
import {
    adminDataRoute,
    adminGpsOverridesRoute,
    adminGroupsRoute,
    adminLandmarksRoute,
    adminProcessingRoute,
    adminRolesRoute,
    adminUsersRoute
} from "../_routeTree";
import { AuthContext } from "../../_contexts/AuthContext";
import { canEditGps, canEditPlaces, canManageUsers } from "../../_models/AccountStatus";

import NavGroup, { NavEntry } from "../../_components/toolbar/NavGroup";
import ToolbarLayout from "../../_components/toolbar/ToolbarLayout";

// the area's pages, or those of them that are for this reader
const Toolbar: Component = () => {
    const [auth] = useContext(AuthContext);

    const entries = createMemo((): NavEntry[] => [
        ...(auth.accountStatus?.isAdmin
            ? [
                  { route: adminData, link: linkOptions({ to: adminDataRoute.to }) },
                  { route: adminProcessing, link: linkOptions({ to: adminProcessingRoute.to }) }
              ]
            : []),
        ...(canEditPlaces(auth.accountStatus)
            ? [{ route: adminLandmarks, link: linkOptions({ to: adminLandmarksRoute.to }) }]
            : []),
        ...(canEditGps(auth.accountStatus)
            ? [{ route: adminGpsOverrides, link: linkOptions({ to: adminGpsOverridesRoute.to }) }]
            : []),
        ...(canManageUsers(auth.accountStatus)
            ? [
                  { route: adminUsers, link: linkOptions({ to: adminUsersRoute.to }) },
                  { route: adminGroups, link: linkOptions({ to: adminGroupsRoute.to }) },
                  { route: adminRoles, link: linkOptions({ to: adminRolesRoute.to }) }
              ]
            : [])
    ]);

    return <ToolbarLayout nav={<NavGroup entries={entries()} />} />;
};

export default Toolbar;
