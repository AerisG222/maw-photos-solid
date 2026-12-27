import { Group } from "../../_models/Group";
import { Uuid } from "../../_models/Uuid";

/*
   The site group every admin is in.

   A restriction applies to admins like anyone else - maw-media makes no
   exception - so a photo restricted to groups its admin is not in drops out
   of everything they browse. Bulk edit's Restricted Photos still lists it, so
   it is not lost, but it is rarely what was meant: the screens that set a
   restriction ask an admin before leaving this group off. Nobody else is asked,
   as maw-media keeps it on whatever they send.
*/
export const AdminGroup = "admin";

// the site's own, not one somebody made and called admin
export const findAdminGroupId = (groups: readonly Group[] | undefined) =>
    groups?.find(group => group.name === AdminGroup && !group.ownerId)?.id;

export const excludesAdmin = (selected: readonly Uuid[], adminGroupId: Uuid | undefined) =>
    selected.length > 0 && !selected.some(id => id === adminGroupId);

export const sameGroups = (a: readonly Uuid[], b: readonly Uuid[]) =>
    a.length === b.length && a.every(id => b.includes(id));

export const groupNames = (ids: readonly Uuid[], groups: readonly Group[] | undefined) =>
    ids.map(id => groups?.find(group => group.id === id)?.name ?? "unknown group");
