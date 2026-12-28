import { Component, createMemo } from "solid-js";
import { linkOptions } from "@tanstack/solid-router";

import { sharingGroups, sharingInvitations, sharingPhotos } from "../_routes";
import { sharingGroupsRoute, sharingInvitationsRoute, sharingPhotosRoute } from "../_routeTree";
import { useSharingArea } from "../../_contexts/api/sharing";

import NavGroup, { NavEntry } from "../../_components/toolbar/NavGroup";
import ToolbarLayout from "../../_components/toolbar/ToolbarLayout";

// the area's pages, less inviting for somebody who may not
const Toolbar: Component = () => {
    const area = useSharingArea();

    const entries = createMemo((): NavEntry[] => [
        { route: sharingGroups, link: linkOptions({ to: sharingGroupsRoute.to }) },
        ...(area.canInvite()
            ? [{ route: sharingInvitations, link: linkOptions({ to: sharingInvitationsRoute.to }) }]
            : []),
        { route: sharingPhotos, link: linkOptions({ to: sharingPhotosRoute.to }) }
    ]);

    return <ToolbarLayout nav={<NavGroup entries={entries()} />} />;
};

export default Toolbar;
