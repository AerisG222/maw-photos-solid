import { Accessor } from "solid-js";

import {
    useCategoriesForYear,
    useCategory,
    useUnlistedCategory
} from "../_contexts/api/categories";
import { MediaParams } from "./services/_navigation";
import { Uuid } from "../_models/Uuid";
import { suspending } from "../_contexts/api/_queryHooks";

/*
   The category the address names, by its year and slug.

   The API knows a category by id, the address by year and slug, so the year's
   list - almost always cached already - is what joins the two. Every media
   view asks this way. The feeds and the random stack used to wait instead for
   their list of media to arrive, find the open photo in it, and copy its
   category's id across in an effect, so the breadcrumb could only start loading
   once the photos had. The address names the photo's category from the start.

   Nothing while the address names no category - a feed or the random stack
   with no photo open.

   `known` is a category id already in hand - the open photo's, once its list
   has loaded - which needs no lookup at all. The year's list is asked for only
   while there is none, so stepping through the random stack, which spans every
   year, does not fetch a year's list for each year it crosses.
*/
export const useAddressedCategory = (
    params: Accessor<MediaParams>,
    known: Accessor<Uuid | undefined> = () => undefined
) => {
    // NaN, which leaves the year's list switched off, while there is an id already
    const year = () => (known() ? Number.NaN : parseInt(params().categoryYear ?? "", 10));
    const categoriesForYear = useCategoriesForYear(year);

    /*
       The year's list read plainly, not through the settled `data`, which
       reads it through `latest`: the id is the key the category and its media
       are asked by, and with `latest` here, asking the year's list and the
       media again at once - as saving a photo's GPS does - left the screen
       holding for good. The next photo was addressed and never drawn, and the
       Inspector's cards emptied out. Read plainly, the id waits for the list
       while it is asked again, which is what a key should do.

       Only once it has an answer: a list not yet loaded, or switched off,
       would wait for good.
    */
    const listed = suspending(categoriesForYear);

    /*
       Everything is read up front, so all of it is tracked. Reading only what
       was needed - the known id, then the year's list - meant a run with no
       list never read the address; and once the photo's own id had switched
       the list off, nothing it tracked could change again, so the breadcrumb
       never appeared after a photo was picked from the random grid.
    */
    const listedId = () => {
        const id = known();
        const slug = params().categorySlug;
        const wantedYear = year();
        const categories =
            listed.isSuccess || listed.isRefetchError ? listed.data.categories : undefined;

        return (
            id ??
            categories?.find(category => category.year === wantedYear && category.slug === slug)?.id
        );
    };

    // once the year's list has answered without it: one with no photos is not in there
    const unlisted = useUnlistedCategory(() => {
        const slug = params().categorySlug;
        const wantedYear = year();
        const isMissing = (listed.isSuccess || listed.isRefetchError) && listedId() === undefined;

        return slug && isMissing && !Number.isNaN(wantedYear)
            ? { year: wantedYear, slug }
            : undefined;
    });

    const categoryId = () => listedId() ?? unlisted.data ?? undefined;

    const category = useCategory(categoryId);

    // `lookups` is what stands between the address and the id
    return { lookups: [categoriesForYear, unlisted] as const, categoryId, category };
};
