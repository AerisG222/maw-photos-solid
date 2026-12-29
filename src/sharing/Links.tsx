import { Component } from "solid-js";

import AllLinks from "./components/AllLinks";
import Page from "./components/Page";

const Links: Component = () => (
    <Page title="Links" errorTitle="Could not load your links">
        <AllLinks />
    </Page>
);

export default Links;
