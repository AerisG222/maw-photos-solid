import { Component } from "solid-js";
import { linkOptions } from "@tanstack/solid-router";

import { adminData, adminLandmarks } from "../_routes";
import { adminDataRoute, adminLandmarksRoute } from "../_routeTree";

import NavGroup from "../../_components/toolbar/NavGroup";
import ToolbarLayout from "../../_components/toolbar/ToolbarLayout";

// the area's pages
const Toolbar: Component = () => (
    <ToolbarLayout
        nav={
            <NavGroup
                entries={[
                    { route: adminData, link: linkOptions({ to: adminDataRoute.to }) },
                    { route: adminLandmarks, link: linkOptions({ to: adminLandmarksRoute.to }) }
                ]}
            />
        }
    />
);

export default Toolbar;
