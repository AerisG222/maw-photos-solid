import { Component, For, useContext } from "solid-js";

import { AuthContext } from "../_contexts/AuthContext";
import { useSharingArea } from "../_contexts/api/sharing";
import { canUseAdminArea } from "../_models/AccountStatus";
import { getAreas } from "../areas";

const ViewReleaseNotes: Component = () => {
    const areas = getAreas();
    const [auth] = useContext(AuthContext);
    const sharingArea = useSharingArea();

    return (
        <>
            <h1 class="head1">Help</h1>

            <For
                each={[
                    areas.categories,
                    areas.people,
                    areas.places,
                    areas.search,
                    areas.random,
                    areas.stats,
                    ...(sharingArea.isOffered() ? [areas.sharing] : []),
                    areas.about,
                    ...(canUseAdminArea(auth.accountStatus) ? [areas.admin] : []),
                    areas.settings
                ].map(area => area.display)}
            >
                {route => (
                    <div class="mb-4">
                        <p class="head3">
                            <span class={"text-lg align-bottom " + route.icon} /> - {route.name}
                        </p>
                        <p>{route.helpText}</p>
                    </div>
                )}
            </For>

            <div class="my-8">
                <h3 class="head3">Keyboard Shortcuts</h3>
                <p>
                    Throughout the app, toolbars and other controls can often be controlled via the
                    keyboard in addition to clicking the on screen buttons. To view the available
                    keyboard shortcuts for a given screen, just type '?'.
                </p>
            </div>
        </>
    );
};

export default ViewReleaseNotes;
