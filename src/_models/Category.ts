import { parseISO } from "date-fns";

import { Uuid } from "./Uuid";
import { Media } from "./Media";
import { MediaType } from "./MediaType";
import type { ManagedCategory } from "./Sharing";

export interface Category {
    id: Uuid;
    year: number;
    slug: string;
    name: string;
    effectiveDate: Date;
    modified: Date;
    isFavorite: boolean;
    // none in one with no photos, which only whoever looks after it comes across
    teaser: Media | undefined;
    mediaTypes: MediaType[];
}

// Wire shape as returned by the API: dates arrive as ISO strings (JSON has no
// Date type). Use `mapCategory` to convert a DTO into a domain `Category`.
export interface CategoryDto extends Omit<Category, "effectiveDate" | "modified"> {
    effectiveDate: string;
    modified: string;
}

export const mapCategory = (dto: CategoryDto): Category => ({
    ...dto,
    effectiveDate: parseISO(dto.effectiveDate),
    modified: parseISO(dto.modified)
});

// one the listings leave out, as there is nothing in it to show
export const mapEmptyCategory = (category: ManagedCategory): Category => ({
    id: category.id,
    year: category.year,
    slug: category.slug,
    name: category.name,
    effectiveDate: parseISO(category.effectiveDate),
    modified: parseISO(category.modified),
    isFavorite: false,
    teaser: undefined,
    mediaTypes: []
});
