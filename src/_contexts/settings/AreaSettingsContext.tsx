import { createContext, ParentComponent } from "solid-js";

import { AreaSettingsState } from "./_state";
import { loadAreaSettings } from "./_migrate";
import { KEY_SETTINGS_V2_AREA } from "./_storage";
import { createPersistedStore } from "./_persisted";

export type { AreaSettingsState, FeedListing } from "./_state";
export { defaultAreaSettings } from "./_state";

export type AreaSettingsContextValue = [
    state: AreaSettingsState,
    actions: {
        updateArea: (change: Partial<AreaSettingsState>) => void;
    }
];

export const AreaSettingsContext = createContext<AreaSettingsContextValue>();

export const AreaSettingsProvider: ParentComponent = props => {
    const [state, updateArea] = createPersistedStore(KEY_SETTINGS_V2_AREA, loadAreaSettings());

    return (
        <AreaSettingsContext value={[state, { updateArea }]}>{props.children}</AreaSettingsContext>
    );
};
