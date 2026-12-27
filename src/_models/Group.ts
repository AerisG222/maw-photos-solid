import { Uuid } from "./Uuid";

/*
   People who may see the same things. A category is shared with groups, and a
   photo can be restricted to some of them.

   Known by id everywhere else: a name is only unique per owner, so two people
   can each have a "friend". `ownerId` is null for one of the site's own.
*/
export interface Group {
    id: Uuid;
    name: string;
    ownerId: Uuid | null;
}
