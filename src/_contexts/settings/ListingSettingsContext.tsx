import { createContext, ParentComponent } from "solid-js";

import { LabelArea, ListingSettingsState } from "./_state";
import { loadListingSettings } from "./_migrate";
import { KEY_SETTINGS_V2_LISTING } from "./_storage";
import { createPersistedStore } from "./_persisted";

export type { LabelArea, ListingSettingsState } from "./_state";
export { defaultListingSettings } from "./_state";

export type ListingSettingsContextValue = [
    state: ListingSettingsState,
    actions: {
        updateListing: (change: Partial<ListingSettingsState>) => void;
        setShowLabels: (area: LabelArea, showLabels: boolean) => void;
    }
];

export const ListingSettingsContext = createContext<ListingSettingsContextValue>();

export const ListingSettingsProvider: ParentComponent = props => {
    const [state, updateListing] = createPersistedStore(
        KEY_SETTINGS_V2_LISTING,
        loadListingSettings()
    );

    const setShowLabels = (area: LabelArea, showLabels: boolean) =>
        updateListing({ labels: { ...state.labels, [area]: showLabels } });

    return (
        <ListingSettingsContext value={[state, { updateListing, setShowLabels }]}>
            {props.children}
        </ListingSettingsContext>
    );
};
