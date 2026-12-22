import { Component } from "solid-js";

import DataSummary from "./components/DataSummary";
import Layout from "../_components/layout/Layout";
import Loading from "../_components/loading/Loading";
import QueryBoundary from "../_components/state/QueryBoundary";
import Toolbar from "./components/Toolbar";

const Data: Component = () => (
    <Layout toolbar={<Toolbar />} title="Data" pageTitle="Data Admin">
        <QueryBoundary errorTitle="Could not load the data summary" skeleton={<Loading />}>
            <DataSummary />
        </QueryBoundary>
    </Layout>
);

export default Data;
