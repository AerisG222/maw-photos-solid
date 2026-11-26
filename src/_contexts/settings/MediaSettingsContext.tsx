import { createContext, ParentComponent } from "solid-js";

import { InspectorCardIdType, allInspectorCards } from "../../_models/InspectorCard";
import { MediaSettingsState } from "./_state";
import { loadMediaSettings } from "./_migrate";
import { KEY_SETTINGS_V2_MEDIA } from "./_storage";
import { createPersistedStore } from "./_persisted";

export type { MediaSettingsState } from "./_state";
export { defaultMediaSettings } from "./_state";

export type MediaSettingsContextValue = [
    state: MediaSettingsState,
    actions: {
        updateMedia: (change: Partial<MediaSettingsState>) => void;
        toggleInspectorCard: (card: InspectorCardIdType) => void;
    }
];

export const MediaSettingsContext = createContext<MediaSettingsContextValue>();

export const MediaSettingsProvider: ParentComponent = props => {
    const [state, updateMedia] = createPersistedStore(KEY_SETTINGS_V2_MEDIA, loadMediaSettings());

    /*
       Order is the rail's order, so a card re-opened later returns to where it
       was rather than jumping to the end.
    */
    const toggleInspectorCard = (card: InspectorCardIdType) =>
        updateMedia({
            inspectorCards: state.inspectorCards.includes(card)
                ? state.inspectorCards.filter((c: InspectorCardIdType) => c !== card)
                : allInspectorCards.filter(c => c === card || state.inspectorCards.includes(c))
        });

    return (
        <MediaSettingsContext value={[state, { updateMedia, toggleInspectorCard }]}>
            {props.children}
        </MediaSettingsContext>
    );
};
