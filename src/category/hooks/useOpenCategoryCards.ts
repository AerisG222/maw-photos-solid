import { useContext } from "solid-js";

import { MediaSettingsContext } from "../../_contexts/settings/MediaSettingsContext";
import {
    InspectorCardCategoryDetails,
    InspectorCardCategorySharing,
    allInspectorCards
} from "../../_models/InspectorCard";

// opens the sidebar with a category's own cards, beside whichever were open
export const useOpenCategoryCards = () => {
    const [settings, { updateMedia }] = useContext(MediaSettingsContext);

    return () =>
        updateMedia({
            inspectorOpen: true,
            inspectorCards: allInspectorCards.filter(
                card =>
                    card === InspectorCardCategoryDetails ||
                    card === InspectorCardCategorySharing ||
                    settings.inspectorCards.includes(card)
            )
        });
};
