import { ParentComponent } from "solid-js";
import { linkOptions } from "@tanstack/solid-router";

import {
    settingsAppearance,
    settingsCategories,
    settingsMedia,
    settingsPeople,
    settingsPlaces,
    settingsSearch,
    settingsShortcuts,
    settingsSignIns
} from "../_routes";

import NavGroup from "../../_components/toolbar/NavGroup";
import ToolbarLayout from "../../_components/toolbar/ToolbarLayout";
import {
    settingsAppearanceRoute,
    settingsCategoriesRoute,
    settingsMediaRoute,
    settingsPeopleRoute,
    settingsPlacesRoute,
    settingsSearchRoute,
    settingsShortcutsRoute,
    settingsSignInsRoute
} from "../_routeTree";

const Toolbar: ParentComponent = () => {
    return (
        <ToolbarLayout
            nav={
                <NavGroup
                    entries={[
                        {
                            route: settingsAppearance,
                            link: linkOptions({ to: settingsAppearanceRoute.to })
                        },
                        {
                            route: settingsCategories,
                            link: linkOptions({ to: settingsCategoriesRoute.to })
                        },
                        { route: settingsMedia, link: linkOptions({ to: settingsMediaRoute.to }) },
                        {
                            route: settingsPeople,
                            link: linkOptions({ to: settingsPeopleRoute.to })
                        },
                        {
                            route: settingsPlaces,
                            link: linkOptions({ to: settingsPlacesRoute.to })
                        },
                        {
                            route: settingsSearch,
                            link: linkOptions({ to: settingsSearchRoute.to })
                        },
                        {
                            route: settingsShortcuts,
                            link: linkOptions({ to: settingsShortcutsRoute.to })
                        },
                        {
                            route: settingsSignIns,
                            link: linkOptions({ to: settingsSignInsRoute.to })
                        }
                    ]}
                />
            }
        />
    );
};

export default Toolbar;
