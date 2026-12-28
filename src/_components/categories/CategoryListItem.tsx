import { Component, Show, createSignal, onSettled } from "solid-js";
import { Link } from "@tanstack/solid-router";

import { defaultListThumbnailSize, getThumbnailSize } from "../../_models/ThumbnailSize";
import { Category } from "../../_models/Category";
import { MediaTypePhoto, MediaTypeVideo } from "../../_models/MediaType";
import { getMediaTeaserUrl } from "../../_models/utils/MediaUtils";

import { hasRevealed, markRevealed } from "../loading/_imageReveal";

import FavoriteIcon from "../icon/FavoriteIcon";
import IconButton from "../icon/IconButton";
import MediaTypeIcon from "../icon/MediaTypeIcon";
import { categoryRoute } from "../../category/_routeTree";
import CategoryMarks from "./CategoryMarks";
import { shownIsFavorite } from "../icon/_shownFavorite";

interface Props {
    category: Category;
    eager: boolean;
    showYear?: boolean;
    setIsFavorite: (category: Category, isFavorite: boolean) => void;
}

const CategoryListItem: Component<Props> = props => {
    const size = getThumbnailSize(defaultListThumbnailSize);
    const teaserUrl = () => getMediaTeaserUrl(props.category.teaser);

    // a teaser already seen this session starts visible - see _imageReveal
    const [teaserLoaded, setTeaserLoaded] = createSignal(hasRevealed(teaserUrl()));

    let img!: HTMLImageElement;

    const reveal = () => {
        markRevealed(teaserUrl());
        setTeaserLoaded(true);
    };

    onSettled(() => {
        if (img.complete) {
            reveal();
        }
    });

    const onClickFavorite = () => {
        if (props.setIsFavorite) {
            props.setIsFavorite(props.category, !shownIsFavorite(props.category));
        }
    };

    return (
        <Link
            to={categoryRoute.to}
            params={{
                categoryYear: String(props.category.year),
                categorySlug: props.category.slug
            }}
            class="group flex items-center cursor-pointer p-1 bg-base-200 border-b-1 border-b-secondary/10
                hover:bg-base-300 hover:text-primary
                transition-[background-color,color] duration-200 ease-out"
        >
            <img
                ref={img}
                src={teaserUrl()}
                /* the row prints the name a few pixels to the right */
                alt=""
                width={size.width}
                height={size.height}
                class={{
                    inline: true,
                    "transition-[filter,opacity]": true,
                    "duration-[400ms]": true,
                    "ease-out": true,
                    "opacity-0": !teaserLoaded(),
                    "opacity-100": teaserLoaded()
                }}
                loading={props.eager ? "eager" : "lazy"}
                onLoad={reveal}
                onError={reveal}
            />

            <MediaTypeIcon
                extraClasses={`ml-2 text-lg text-primary ${props.category.mediaTypes.includes(MediaTypePhoto) ? "opacity-100" : "opacity-10"}`}
                mediaType={MediaTypePhoto}
            />
            <MediaTypeIcon
                extraClasses={`ml-1 text-lg text-primary ${props.category.mediaTypes.includes(MediaTypeVideo) ? "opacity-100" : "opacity-10"}`}
                mediaType={MediaTypeVideo}
            />

            <Show when={props.showYear}>
                <span class="ml-2 md:ml-4">{props.category.effectiveDate.getFullYear()}</span>
                <span class="mr-[-0.5rem] md:mr-0 md:ml-4 icon-md icon-[ic--round-arrow-right]" />
            </Show>

            <span class="ml-2 md:ml-4">{props.category.name}</span>
            <CategoryMarks categoryId={props.category.id} class="ml-2 shrink-0 flex-wrap" />

            <span class="grow" />

            <IconButton
                label={
                    shownIsFavorite(props.category) ? "Remove from favorites" : "Add to favorites"
                }
                onClick={onClickFavorite}
                buttonClasses="btn-lg mr-4"
            >
                <FavoriteIcon
                    isFavorite={shownIsFavorite(props.category)}
                    subjectId={props.category.id}
                    extraClasses="hover:text-primary"
                />
            </IconButton>
        </Link>
    );
};

export default CategoryListItem;
