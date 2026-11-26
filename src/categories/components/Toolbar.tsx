import { ParentComponent, Show, children, useContext } from "solid-js";
import { linkOptions } from "@tanstack/solid-router";
import { AreaSettingsContext } from "../../_contexts/settings/AreaSettingsContext";

import { categoriesGrid, categoriesList } from "../_routes";

import NavGroup from "../../_components/toolbar/NavGroup";
import ToolbarDivider from "../../_components/toolbar/ToolbarDivider";
import ToolbarLayout from "../../_components/toolbar/ToolbarLayout";
import { categoriesGridRoute, categoriesListRoute } from "../_routeTree";

const Toolbar: ParentComponent = props => {
    const [area, { updateArea }] = useContext(AreaSettingsContext);

    const c = children(() => props.children);

    return (
        <ToolbarLayout
            nav={
                <NavGroup
                    entries={[
                        {
                            route: categoriesGrid,
                            link: linkOptions({
                                to: categoriesGridRoute.to,
                                search: previous => ({ ...previous, year: area.categoryYearFilter })
                            }),
                            clickHandler: () => updateArea({ categoriesView: "grid" })
                        },
                        {
                            route: categoriesList,
                            link: linkOptions({
                                to: categoriesListRoute.to,
                                search: previous => ({ ...previous, year: area.categoryYearFilter })
                            }),
                            clickHandler: () => updateArea({ categoriesView: "list" })
                        }
                    ]}
                />
            }
        >
            <Show when={!!c()}>
                <ToolbarDivider />
                {c()}
            </Show>
        </ToolbarLayout>
    );
};

export default Toolbar;
