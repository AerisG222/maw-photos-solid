import { ParentComponent, useContext } from "solid-js";
import { linkOptions } from "@tanstack/solid-router";

import {
    settingsAppearance,
    settingsCategories,
    settingsLandmarks,
    settingsMedia,
    settingsPeople,
    settingsPlaces,
    settingsSearch,
    settingsShortcuts
} from "../_routes";

import { AuthContext } from "../../_contexts/AuthContext";
import NavGroup from "../../_components/toolbar/NavGroup";
import ToolbarLayout from "../../_components/toolbar/ToolbarLayout";
import {
    settingsAppearanceRoute,
    settingsCategoriesRoute,
    settingsLandmarksRoute,
    settingsMediaRoute,
    settingsPeopleRoute,
    settingsPlacesRoute,
    settingsSearchRoute,
    settingsShortcutsRoute
} from "../_routeTree";

const Toolbar: ParentComponent = () => {
    const [auth] = useContext(AuthContext);

    // the landmark review is an admin's page; its route sends anyone else away
    const adminEntries = () =>
        auth.accountStatus?.isAdmin
            ? [
                  {
                      route: settingsLandmarks,
                      link: linkOptions({ to: settingsLandmarksRoute.to })
                  }
              ]
            : [];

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
                        ...adminEntries(),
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
                        }
                    ]}
                />
            }
        />
    );
};

export default Toolbar;
