import { Component } from "solid-js";

import { settingsSignInsRoute } from "./_routeTree";

import Layout from "../_components/layout/Layout";
import QueryBoundary from "../_components/state/QueryBoundary";
import PanelContainer from "./components/PanelContainer";
import SignInPanel from "./components/SignInPanel";
import Toolbar from "./components/Toolbar";

const ViewSignIns: Component = () => {
    const search = settingsSignInsRoute.useSearch();

    return (
        <Layout toolbar={<Toolbar />} title="Sign-in" pageTitle="Sign-in Settings">
            <PanelContainer>
                <QueryBoundary errorTitle="Your sign-ins could not be loaded">
                    <SignInPanel hasSignedInAgain={search().add === "true"} />
                </QueryBoundary>
            </PanelContainer>
        </Layout>
    );
};

export default ViewSignIns;
