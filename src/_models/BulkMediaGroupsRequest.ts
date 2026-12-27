import { Uuid } from "./Uuid";

export interface BulkMediaGroupsRequest {
    mediaIds: Uuid[];
    groups: Uuid[];
}
