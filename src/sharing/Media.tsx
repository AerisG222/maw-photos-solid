import { Component } from "solid-js";

import Page from "./components/Page";
import YourMedia from "./components/YourMedia";

const Media: Component = () => (
    <Page title="Your Media" errorTitle="Could not load your media">
        <YourMedia />
    </Page>
);

export default Media;
