import { Component } from "solid-js";
import { linkOptions } from "@tanstack/solid-router";

import { adminData } from "../_routes";
import { adminDataRoute } from "../_routeTree";

import NavGroup from "../../_components/toolbar/NavGroup";
import ToolbarLayout from "../../_components/toolbar/ToolbarLayout";

// the area's pages - which draws nothing while there is only the one
const Toolbar: Component = () => (
    <ToolbarLayout
        nav={
            <NavGroup
                entries={[{ route: adminData, link: linkOptions({ to: adminDataRoute.to }) }]}
            />
        }
    />
);

export default Toolbar;
