import { Component, useContext } from "solid-js";

import { AreaSettingsContext } from "../_contexts/settings/AreaSettingsContext";
import { ListingSettingsContext } from "../_contexts/settings/ListingSettingsContext";

import MediaFilterOptions from "../_components/filters/MediaFilterOptions";
import Panel from "./components/Panel";
import PanelContainer from "./components/PanelContainer";
import Toggle from "../_components/input/Toggle";
import Toolbar from "./components/Toolbar";
import Layout from "../_components/layout/Layout";

const ViewPlaces: Component = () => {
    const [area, { updateArea }] = useContext(AreaSettingsContext);
    const [listing, { setShowLabels }] = useContext(ListingSettingsContext);

    return (
        <Layout toolbar={<Toolbar />} title="Places" pageTitle="Places Settings">
            <PanelContainer>
                <Panel title="Places Page">
                    <Toggle
                        title="Show Labels"
                        name="placeLabels"
                        isSelected={listing.labels.places}
                        onChange={show => setShowLabels("places", show)}
                    />
                </Panel>

                {/*
                    What a place's media opens on, when it is opened without an
                    address of its own, and how its categories are drawn.
                */}
                <Panel title="Place Media">
                    <Toggle
                        title="Open on Categories"
                        name="placeFeedShowCategories"
                        isSelected={area.placeFeedListing === "categories"}
                        onChange={show =>
                            updateArea({ placeFeedListing: show ? "categories" : "media" })
                        }
                    />
                    <Toggle
                        title="Shuffle Media"
                        name="placeFeedShuffle"
                        isSelected={area.placeFeedShuffle}
                        onChange={placeFeedShuffle => updateArea({ placeFeedShuffle })}
                    />
                    <Toggle
                        title="Show Labels on Categories"
                        name="placeFeedLabels"
                        isSelected={listing.labels.placeFeeds}
                        onChange={show => setShowLabels("placeFeeds", show)}
                    />
                </Panel>

                <Panel title="Place Filters">
                    <MediaFilterOptions
                        filters={area.placeFeedFilters}
                        onChange={changes =>
                            updateArea({
                                placeFeedFilters: { ...area.placeFeedFilters, ...changes }
                            })
                        }
                    />
                </Panel>
            </PanelContainer>
        </Layout>
    );
};

export default ViewPlaces;
