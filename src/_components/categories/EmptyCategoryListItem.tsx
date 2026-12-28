import { Component } from "solid-js";
import { Link } from "@tanstack/solid-router";

import { ManagedCategory } from "../../_models/Sharing";
import { defaultListThumbnailSize, getThumbnailSize } from "../../_models/ThumbnailSize";
import { categoryGridRoute } from "../../category/_routeTree";

import Icon from "../icon/Icon";
import CategoryMarks from "./CategoryMarks";

// EmptyCategoryCard as a row, beside those of CategoryListItem
const EmptyCategoryListItem: Component<{ category: ManagedCategory }> = props => {
    const size = getThumbnailSize(defaultListThumbnailSize);

    return (
        <Link
            to={categoryGridRoute.to}
            params={{
                categoryYear: String(props.category.year),
                categorySlug: props.category.slug,
                mediaSlug: undefined
            }}
            class="group flex items-center cursor-pointer p-1 bg-base-200 border-b-1 border-b-secondary/10
                hover:bg-base-300 hover:text-primary
                transition-[background-color,color] duration-200 ease-out"
        >
            <span
                class="flex shrink-0 items-center justify-center text-muted"
                style={{ width: `${size.width}px`, height: `${size.height}px` }}
            >
                <Icon classes="icon-[ic--round-add-photo-alternate] text-2xl" />
            </span>
            <span class="ml-2 md:ml-4">{props.category.name}</span>
            <span class="ml-2 text-sm text-muted">no photos yet</span>
            <CategoryMarks categoryId={props.category.id} class="ml-2 shrink-0 flex-wrap" />
        </Link>
    );
};

export default EmptyCategoryListItem;
