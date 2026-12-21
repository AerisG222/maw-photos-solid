import { Component } from "solid-js";

import Layout from "../_components/layout/Layout";
import LandmarkTypeList from "./components/LandmarkTypeList";
import Toolbar from "./components/Toolbar";

// an admin's page - its route sends anyone else to the category settings
const Landmarks: Component = () => (
    <Layout toolbar={<Toolbar />} title="Landmarks">
        <LandmarkTypeList />
    </Layout>
);

export default Landmarks;
