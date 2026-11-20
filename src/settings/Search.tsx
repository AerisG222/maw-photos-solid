import { Component, useContext } from "solid-js";

import { AreaSettingsContext } from "../_contexts/settings/AreaSettingsContext";
import { ListingSettingsContext } from "../_contexts/settings/ListingSettingsContext";
import { allCategoryViewModes } from "../_models/CategoryViewMode";
import { allSearchHistoryCounts } from "../_models/SearchHistoryCount";

import MediaFilterOptions from "../_components/filters/MediaFilterOptions";
import Panel from "./components/Panel";
import PanelContainer from "./components/PanelContainer";
import RadioGroup from "../_components/input/RadioGroup";
import Toggle from "../_components/input/Toggle";
import Toolbar from "./components/Toolbar";
import Layout from "../_components/layout/Layout";

const ViewSearch: Component = () => {
    const [area, { setSearchView, setSearchHistoryCount, setSearchFilters }] =
        useContext(AreaSettingsContext);
    const [listing, { setShowLabels }] = useContext(ListingSettingsContext);

    return (
        <Layout toolbar={<Toolbar />} title="Search">
            <PanelContainer>
                <Panel title="Search Page">
                    <RadioGroup
                        title="View Mode"
                        itemArray={allCategoryViewModes}
                        groupName="pageView"
                        selectedValue={area.searchView}
                        onChange={setSearchView}
                    />

                    <Toggle
                        title="Show Labels"
                        name="searchLabels"
                        isSelected={listing.labels.search}
                        onChange={show => setShowLabels("search", show)}
                    />

                    <RadioGroup
                        title="Recent Searches to Remember"
                        itemArray={allSearchHistoryCounts}
                        groupName="searchHistoryCount"
                        selectedValue={area.searchHistoryCount}
                        onChange={setSearchHistoryCount}
                    />
                </Panel>

                <Panel title="Filters">
                    <MediaFilterOptions
                        filters={area.searchFilters}
                        onChange={changes =>
                            setSearchFilters({ ...area.searchFilters, ...changes })
                        }
                    />
                </Panel>
            </PanelContainer>
        </Layout>
    );
};

export default ViewSearch;
