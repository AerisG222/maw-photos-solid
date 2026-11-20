import { Component, Show } from "solid-js";
import { Link } from "@tanstack/solid-router";

import { Category } from "../../_models/Category";
import { categoriesRoute } from "../../categories/_routeTree";
import { categoryRoute } from "../../category/_routeTree";

interface Props {
    showTitleAsLink?: boolean;
    category?: Category;
}

const CategoryBreadcrumb: Component<Props> = props => {
    return (
        <Show when={props.category}>
            {/*
                daisyUI's breadcrumbs draws the separator and, on a screen too
                narrow for a long name, scrolls the trail rather than wrapping it.
                Its own block padding is dropped: the trail sits in a header whose
                height the photo below is sized against.
            */}
            <nav aria-label="Breadcrumb" class="breadcrumbs mx-auto w-fit max-w-full py-0">
                <ul>
                    <li>
                        <Link
                            class="text-primary"
                            to={categoriesRoute.to}
                            search={{ year: props.category!.effectiveDate.getFullYear() }}
                        >
                            {props.category!.effectiveDate.getFullYear()}
                        </Link>
                    </li>
                    <li>
                        <Show
                            when={props.showTitleAsLink}
                            fallback={<span aria-current="page">{props.category!.name}</span>}
                        >
                            <Link
                                class="text-primary"
                                to={categoryRoute.to}
                                params={{
                                    categoryYear: String(props.category!.year),
                                    categorySlug: props.category!.slug
                                }}
                            >
                                {props.category!.name}
                            </Link>
                        </Show>
                    </li>
                </ul>
            </nav>
        </Show>
    );
};

export default CategoryBreadcrumb;
