import { Component } from "solid-js";
import { linkOptions } from "@tanstack/solid-router";

import { adminData, adminGpsOverrides, adminLandmarks } from "../_routes";
import { adminDataRoute, adminGpsOverridesRoute, adminLandmarksRoute } from "../_routeTree";

import NavGroup from "../../_components/toolbar/NavGroup";
import ToolbarLayout from "../../_components/toolbar/ToolbarLayout";

// the area's pages
const Toolbar: Component = () => (
    <ToolbarLayout
        nav={
            <NavGroup
                entries={[
                    { route: adminData, link: linkOptions({ to: adminDataRoute.to }) },
                    { route: adminLandmarks, link: linkOptions({ to: adminLandmarksRoute.to }) },
                    {
                        route: adminGpsOverrides,
                        link: linkOptions({ to: adminGpsOverridesRoute.to })
                    }
                ]}
            />
        }
    />
);

export default Toolbar;
