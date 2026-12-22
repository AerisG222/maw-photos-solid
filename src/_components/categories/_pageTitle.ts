import { Category } from "../../_models/Category";

// with its year: the same name comes around every year, and in the history they are told apart by it
export const categoryPageTitle = (category: Category | undefined) =>
    category ? `${category.name} (${category.effectiveDate.getFullYear()})` : undefined;
