import { Component } from "solid-js";

import GroupList from "./components/GroupList";
import Page from "./components/Page";

const Groups: Component = () => (
    <Page title="Your Groups" errorTitle="Could not load your groups">
        <GroupList />
    </Page>
);

export default Groups;
