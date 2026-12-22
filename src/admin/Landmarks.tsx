import { Component } from "solid-js";

import Layout from "../_components/layout/Layout";
import LandmarkTypeList from "./components/LandmarkTypeList";
import Toolbar from "./components/Toolbar";

const Landmarks: Component = () => (
    <Layout toolbar={<Toolbar />} title="Landmarks" pageTitle="Landmarks Admin">
        <LandmarkTypeList />
    </Layout>
);

export default Landmarks;
