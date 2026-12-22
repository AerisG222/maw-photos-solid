import { Component, useContext } from "solid-js";

import { AreaSettingsContext } from "../_contexts/settings/AreaSettingsContext";
import { ListingSettingsContext } from "../_contexts/settings/ListingSettingsContext";
import { allCategoryViewModes } from "../_models/CategoryViewMode";

import CategoryFilterOptions from "../_components/filters/CategoryFilterOptions";
import Panel from "./components/Panel";
import PanelContainer from "./components/PanelContainer";
import RadioGroup from "../_components/input/RadioGroup";
import Toggle from "../_components/input/Toggle";
import Toolbar from "./components/Toolbar";
import Layout from "../_components/layout/Layout";

const ViewCategories: Component = () => {
    const [area, { updateArea }] = useContext(AreaSettingsContext);
    const [listing, { setShowLabels }] = useContext(ListingSettingsContext);

    return (
        <Layout toolbar={<Toolbar />} title="Categories" pageTitle="Category Settings">
            <PanelContainer>
                <Panel title="Category Page">
                    <RadioGroup
                        title="View"
                        itemArray={allCategoryViewModes}
                        groupName="pageView"
                        selectedValue={area.categoriesView}
                        onChange={categoriesView => updateArea({ categoriesView })}
                    />
                    <Toggle
                        title="Show Labels"
                        name="categoryLabels"
                        isSelected={listing.labels.categories}
                        onChange={show => setShowLabels("categories", show)}
                    />
                </Panel>

                <Panel title="Filters">
                    <CategoryFilterOptions
                        filters={area.categoriesFilters}
                        onChange={changes =>
                            updateArea({
                                categoriesFilters: { ...area.categoriesFilters, ...changes }
                            })
                        }
                    />
                </Panel>
            </PanelContainer>
        </Layout>
    );
};

export default ViewCategories;
