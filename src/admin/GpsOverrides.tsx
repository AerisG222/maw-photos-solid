import { Component } from "solid-js";

import GpsOverrideTable from "./components/GpsOverrideTable";
import Layout from "../_components/layout/Layout";
import Loading from "../_components/loading/Loading";
import QueryBoundary from "../_components/state/QueryBoundary";
import Toolbar from "./components/Toolbar";

const GpsOverrides: Component = () => (
    <Layout toolbar={<Toolbar />} title="GPS Overrides" pageTitle="GPS Overrides Admin">
        <QueryBoundary errorTitle="Could not load the GPS overrides" skeleton={<Loading />}>
            <GpsOverrideTable />
        </QueryBoundary>
    </Layout>
);

export default GpsOverrides;
