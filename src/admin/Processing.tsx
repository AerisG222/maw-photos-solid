import { Component } from "solid-js";

import ProcessingSummary from "./components/ProcessingSummary";
import Layout from "../_components/layout/Layout";
import Loading from "../_components/loading/Loading";
import QueryBoundary from "../_components/state/QueryBoundary";
import Toolbar from "./components/Toolbar";

const Processing: Component = () => (
    <Layout toolbar={<Toolbar />} title="Processing" pageTitle="Processing Admin">
        <QueryBoundary errorTitle="Could not load how processing is going" skeleton={<Loading />}>
            <ProcessingSummary />
        </QueryBoundary>
    </Layout>
);

export default Processing;
