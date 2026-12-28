import { Component, For, useContext } from "solid-js";

import { AreaSettingsContext } from "../_contexts/settings/AreaSettingsContext";
import { ListingSettingsContext } from "../_contexts/settings/ListingSettingsContext";
import { MediaSettingsContext } from "../_contexts/settings/MediaSettingsContext";
import { categoryCards, inspectorCards } from "../_components/inspector/registry";
import { allMapTypes } from "../_models/MapType";
import { allMapZoomLevels } from "../_models/MapZoomLevel";
import { allMediaViews } from "../_models/MediaView";
import { allSlideshowDurations } from "../_models/SlideshowDuration";

import MediaFilterOptions from "../_components/filters/MediaFilterOptions";
import Panel from "./components/Panel";
import PanelContainer from "./components/PanelContainer";
import Select from "../_components/input/Select";
import RadioGroup from "../_components/input/RadioGroup";
import Checkbox from "../_components/input/Checkbox";
import Toolbar from "./components/Toolbar";
import Toggle from "../_components/input/Toggle";
import Layout from "../_components/layout/Layout";

/*
   Looking at one photograph, rather than at a listing of them.

   The inspector's cards come from the registry rather than being listed again
   here. There were eight checkboxes naming eight cards, which is eight chances
   for this page and the panel to disagree about what exists.
*/
const ViewMedia: Component = () => {
    const [settings, { updateMedia, toggleInspectorCard }] = useContext(MediaSettingsContext);
    const [area, { updateArea }] = useContext(AreaSettingsContext);
    const [listing, { updateListing }] = useContext(ListingSettingsContext);

    return (
        <Layout toolbar={<Toolbar />} title="Media" pageTitle="Media Settings">
            <PanelContainer>
                <Panel title="Media Page">
                    <RadioGroup
                        title="View"
                        groupName="mediaView"
                        itemArray={allMediaViews}
                        selectedValue={settings.view}
                        onChange={view => updateMedia({ view })}
                    />
                    <Select
                        title="Slideshow Display Duration"
                        itemArray={allSlideshowDurations}
                        selectedValue={settings.slideshowSeconds}
                        onChange={val => updateMedia({ slideshowSeconds: parseInt(val) })}
                    />
                    <Toggle
                        title="Highlight Faces"
                        name="highlightFaces"
                        isSelected={listing.highlightFaces}
                        onChange={highlightFaces => updateListing({ highlightFaces })}
                    />
                </Panel>

                <Panel title="Inspector">
                    <Toggle
                        title="Show Expanded Panel"
                        name="inspectorOpen"
                        isSelected={settings.inspectorOpen}
                        onChange={inspectorOpen => updateMedia({ inspectorOpen })}
                    />

                    {/* a list of its own, not more of the switch above it */}
                    <h3 class="head3 mt-3">Open Cards</h3>

                    <For each={[...inspectorCards, ...categoryCards]}>
                        {card => (
                            <Checkbox
                                title={card.title}
                                name={`inspector-${card.id}`}
                                isSelected={settings.inspectorCards.includes(card.id)}
                                onChange={() => toggleInspectorCard(card.id)}
                            />
                        )}
                    </For>
                </Panel>

                {/* what a category's photos open filtered to */}
                <Panel title="Category Filters">
                    <MediaFilterOptions
                        filters={area.categoryMediaFilters}
                        onChange={changes =>
                            updateArea({
                                categoryMediaFilters: { ...area.categoryMediaFilters, ...changes }
                            })
                        }
                    />
                </Panel>

                {/* one map preference, read by the map view and by the minimap card */}
                <Panel title="Maps">
                    <RadioGroup
                        title="Map Type"
                        groupName="mapType"
                        itemArray={allMapTypes}
                        selectedValue={settings.mapType}
                        onChange={mapType => updateMedia({ mapType })}
                    />
                    <Select
                        title="Map Zoom Level"
                        itemArray={allMapZoomLevels}
                        selectedValue={settings.mapZoom}
                        onChange={val => updateMedia({ mapZoom: parseInt(val) })}
                    />
                </Panel>
            </PanelContainer>
        </Layout>
    );
};

export default ViewMedia;
