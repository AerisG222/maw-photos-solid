import { Component } from "solid-js";

import Layout from "../_components/layout/Layout";
import Loading from "../_components/loading/Loading";
import QueryBoundary from "../_components/state/QueryBoundary";
import UserAdmin from "./components/UserAdmin";
import Toolbar from "./components/Toolbar";

const Users: Component = () => (
    <Layout toolbar={<Toolbar />} title="Users" pageTitle="Users Admin">
        <QueryBoundary errorTitle="Could not load the users" skeleton={<Loading />}>
            <UserAdmin />
        </QueryBoundary>
    </Layout>
);

export default Users;
