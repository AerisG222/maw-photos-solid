import { Component } from "solid-js";

import Layout from "../_components/layout/Layout";
import Loading from "../_components/loading/Loading";
import QueryBoundary from "../_components/state/QueryBoundary";
import RoleAdmin from "./components/RoleAdmin";
import Toolbar from "./components/Toolbar";

const Roles: Component = () => (
    <Layout toolbar={<Toolbar />} title="Roles" pageTitle="Roles Admin">
        <QueryBoundary errorTitle="Could not load the roles" skeleton={<Loading />}>
            <RoleAdmin />
        </QueryBoundary>
    </Layout>
);

export default Roles;
