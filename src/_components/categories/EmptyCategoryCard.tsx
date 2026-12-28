import { Component, Show, useContext } from "solid-js";
import { linkOptions } from "@tanstack/solid-router";

import { LabelArea, ListingSettingsContext } from "../../_contexts/settings/ListingSettingsContext";
import { ManagedCategory } from "../../_models/Sharing";
import { categoryGridRoute } from "../../category/_routeTree";

import Icon from "../icon/Icon";
import Tile from "../listing/Tile";
import CategoryMarks from "./CategoryMarks";

/*
   A category with no photos, for whoever looks after it. The size of a CategoryCard, and
   leads to the grid, whichever view was used last: a map of nothing says nothing.
*/
const EmptyCategoryCard: Component<{ category: ManagedCategory; area: LabelArea }> = props => {
    const [listing] = useContext(ListingSettingsContext);

    return (
        <Tile
            link={linkOptions({
                to: categoryGridRoute.to,
                params: {
                    categoryYear: String(props.category.year),
                    categorySlug: props.category.slug,
                    mediaSlug: undefined
                }
            })}
            src={undefined}
            surface
            title={props.category.name}
            eager={false}
            placeholder={
                <div class="col-span-full row-span-full flex flex-col items-center justify-center text-xs text-muted">
                    <Icon classes="icon-[ic--round-add-photo-alternate] text-3xl" />
                    no photos yet
                </div>
            }
            label={<Show when={listing.labels[props.area]}>{props.category.name}</Show>}
            badges={{
                bottomLeft: (
                    <CategoryMarks
                        categoryId={props.category.id}
                        class="m-1 flex-col items-start"
                    />
                )
            }}
        />
    );
};

export default EmptyCategoryCard;
