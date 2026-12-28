import { Component } from "solid-js";

import InvitationList from "./components/InvitationList";
import Page from "./components/Page";

const Invitations: Component = () => (
    <Page title="Invitations" errorTitle="Could not load your invitations">
        <InvitationList />
    </Page>
);

export default Invitations;
