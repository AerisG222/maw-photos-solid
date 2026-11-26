import { useContext } from "solid-js";
import { AreaSettingsContext } from "../../_contexts/settings/AreaSettingsContext";
import type { FeedListing } from "../../_contexts/settings/AreaSettingsContext";
import type { LabelArea } from "../../_contexts/settings/ListingSettingsContext";
import { MediaFilters } from "../../_models/MediaFilters";
import { FeedSubject } from "./_routes";

/*
   The pages are shared, but the settings are not: a person and a clan are browsed
   under People, and a place under Places, so each keeps its own.
*/
export const feedLabelArea = (subject: FeedSubject): LabelArea =>
    subject.kind === "place" ? "placeFeeds" : "personFeeds";

export const useFeedPreferences = () => {
    const [area, { updateArea }] = useContext(AreaSettingsContext);

    return {
        rememberListing: (subject: FeedSubject, listing: FeedListing) =>
            updateArea(
                subject.kind === "place"
                    ? { placeFeedListing: listing }
                    : { personFeedListing: listing }
            ),
        rememberShuffle: (subject: FeedSubject, shuffled: boolean) =>
            updateArea(
                subject.kind === "place"
                    ? { placeFeedShuffle: shuffled }
                    : { personFeedShuffle: shuffled }
            ),
        opensShuffled: (subject: FeedSubject) =>
            subject.kind === "place" ? area.placeFeedShuffle : area.personFeedShuffle,
        rememberFilters: (subject: FeedSubject, filters: MediaFilters) =>
            updateArea(
                subject.kind === "place"
                    ? { placeFeedFilters: filters }
                    : { personFeedFilters: filters }
            )
    };
};
