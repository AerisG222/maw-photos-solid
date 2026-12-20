import { SearchSchemaInput } from "@tanstack/solid-router";

/*
   One screen for the place tree, whoever is looking at it.

   Administering a place - choosing the photograph that represents it, merging a
   duplicate, moving one the geocoder filed wrongly - used to be a parallel screen
   under /admin/places. It was the same drill-down with three more buttons, and
   keeping the two apart cost a duplicate copy of the browse and dropped the
   primary nav highlight every time an admin crossed between them.

   So the actions live here instead. They were behind an edit mode, carried in
   the query string as `edit`, which an admin turned on; they are now simply
   shown to admins - see PlaceAdminTools for why. An old link that still says
   `edit` is read as if it did not: nothing reads the flag any more.
*/
export interface PlacesSearch {
    // a search across the whole tree
    q?: string;
}

export const validatePlacesSearch = (search: PlacesSearch & SearchSchemaInput): PlacesSearch => {
    // typed as what a link may pass; the address bar can hold anything
    const raw = search as unknown as Record<string, unknown>;
    const result: PlacesSearch = {};
    const q = typeof raw.q === "string" ? raw.q.trim() : "";

    if (q) {
        result.q = q;
    }

    return result;
};
