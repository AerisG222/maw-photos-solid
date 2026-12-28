import { Component } from "solid-js";

import Page from "./components/Page";
import YourPhotos from "./components/YourPhotos";

const Photos: Component = () => (
    <Page title="Your Photos" errorTitle="Could not load your photos">
        <YourPhotos />
    </Page>
);

export default Photos;
