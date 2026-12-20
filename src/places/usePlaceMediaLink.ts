import { useContext } from "solid-js";

import { AreaSettingsContext } from "../_contexts/settings/AreaSettingsContext";
import { feedGridLink } from "../_media/feed/_routes";
import { newMediaSeed } from "../_models/utils/MediaUtils";
import { Uuid } from "../_models/Uuid";

/*
   Where "this place's photographs" leads: its feed, with the filters and the
   shuffle last chosen for place feeds. Shared by the toolbar's Media entry and
   the photographs link on every place card, so the two never disagree about
   what the same click shows.

   One seed for as long as the caller is mounted, so hovering a link loads what a
   click then opens.
*/
export const usePlaceMediaLink = () => {
    const [area] = useContext(AreaSettingsContext);
    const seed = newMediaSeed();

    return (id: Uuid) =>
        feedGridLink({ kind: "place", id }, undefined, {
            ...area.placeFeedFilters,
            ...(area.placeFeedShuffle ? { seed } : {})
        });
};
