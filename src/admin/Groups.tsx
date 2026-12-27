import { Component } from "solid-js";

import Layout from "../_components/layout/Layout";
import Loading from "../_components/loading/Loading";
import QueryBoundary from "../_components/state/QueryBoundary";
import GroupAdmin from "./components/GroupAdmin";
import Toolbar from "./components/Toolbar";

const Groups: Component = () => (
    <Layout toolbar={<Toolbar />} title="Site Groups" pageTitle="Site Groups Admin">
        <QueryBoundary errorTitle="Could not load the groups" skeleton={<Loading />}>
            <GroupAdmin />
        </QueryBoundary>
    </Layout>
);

export default Groups;
