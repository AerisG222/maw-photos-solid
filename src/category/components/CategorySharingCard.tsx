import { Component } from "solid-js";

import {
    useCategorySharing,
    useManagedCategory,
    useSetHideLocations
} from "../../_contexts/api/sharing";
import { suspending } from "../../_contexts/api/_queryHooks";
import { Uuid } from "../../_models/Uuid";

import { createSaved } from "../../_components/input/_createSaved";
import Toggle from "../../_components/input/Toggle";
import Section from "../../_components/layout/Section";
import Problem from "../../sharing/components/Problem";
import CategoryAudience from "./CategoryAudience";
import CategoryLinks from "./CategoryLinks";

/*
   Who sees a category, and how much, in the sidebar for whoever looks after it. Everything
   takes effect as it is pressed, as each is one decision.
*/
const CategorySharingCard: Component<{ categoryId: Uuid }> = props => {
    const category = suspending(useManagedCategory(() => props.categoryId));
    const sharing = suspending(useCategorySharing(() => props.categoryId));
    const hideLocations = useSetHideLocations();

    // what went wrong is shown below it
    const [isHidden, setIsHidden] = createSaved(
        () => sharing.data.hideLocations,
        hide => hideLocations.mutate({ id: props.categoryId, hide })
    );

    return (
        <div class="flex flex-col gap-2">
            <CategoryAudience category={category.data} sharing={sharing.data} />

            <CategoryLinks categoryId={props.categoryId} />

            <Section title="Locations">
                <Toggle
                    name="hide-locations"
                    title="Hide where this media was taken"
                    isSelected={isHidden()}
                    onChange={setIsHidden}
                />
                <p class="text-sm text-muted">
                    From everybody it is shared with, on maps, in search and in the details of a
                    photo or video. It does not hide what those show, or what people write.
                </p>
                <Problem error={hideLocations.error} />
            </Section>
        </div>
    );
};

export default CategorySharingCard;
