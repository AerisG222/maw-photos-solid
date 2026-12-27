import { Uuid } from "./Uuid";

// the whole set of groups, not a delta - see the route in maw-media
export interface CategoryGroupsRequest {
    categoryId: Uuid;
    groups: Uuid[];
}
