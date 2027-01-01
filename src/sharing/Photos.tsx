import { Component } from "solid-js";

import Page from "./components/Page";
import YourPhotos from "./components/YourPhotos";

const Photos: Component = () => (
    <Page title="Your Media" errorTitle="Could not load your media">
        <YourPhotos />
    </Page>
);

export default Photos;
