import { Component, createMemo } from "solid-js";
import { linkOptions } from "@tanstack/solid-router";

import { sharingGroups, sharingInvitations, sharingLinks, sharingPhotos } from "../_routes";
import {
    sharingGroupsRoute,
    sharingInvitationsRoute,
    sharingLinksRoute,
    sharingPhotosRoute
} from "../_routeTree";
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
        ...(area.canMakeLinks()
            ? [{ route: sharingLinks, link: linkOptions({ to: sharingLinksRoute.to }) }]
            : []),
        { route: sharingPhotos, link: linkOptions({ to: sharingPhotosRoute.to }) }
    ]);

    return <ToolbarLayout nav={<NavGroup entries={entries()} />} />;
};

export default Toolbar;
