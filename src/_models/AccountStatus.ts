import { Uuid } from "./Uuid";

export interface AccountStatus {
    status: "active" | "inactive";
    isAdmin: boolean;
    // everything they may do, as codes - all of them for an admin. Missing from an
    // API older than this, where only admins may do anything
    permissions?: readonly string[];
    // who they are here - not given for somebody who has not been let in
    id?: Uuid | null;
}

// the codes the screens ask about - maw-media's media.permission says what each allows
const ManageUsers = "user:manage";
const CreateCategories = "category:create";
const EditCategories = "category:edit";
const ShareCategories = "category:share";
const EditGps = "gps:edit";
const EditPlaces = "place:edit";

// no exception for an admin: an API that does not send this has nothing to manage them with
export const canManageUsers = (status: AccountStatus | undefined) =>
    !!status?.permissions?.includes(ManageUsers);

/*
   An admin may do everything, and is asked about apart from the codes so that
   nothing is lost with an API too old to send them.

   All of these only decide what is offered. The API decides for itself, and
   more closely: what somebody made is theirs to change without any of them.
*/
const holds = (permission: string) => (status: AccountStatus | undefined) =>
    !!status?.isAdmin || !!status?.permissions?.includes(permission);

export const canCreateCategories = holds(CreateCategories);
export const canEditCategories = holds(EditCategories);
export const canShareCategories = holds(ShareCategories);
export const canEditGps = holds(EditGps);
export const canEditPlaces = holds(EditPlaces);

/*
   Only admins for now: until uploads are archived too there is one copy of them. After that it is
   for whoever may add to the category, which the API says. It refuses everybody else as well.
*/
export const canUpload = (status: AccountStatus | undefined) => !!status?.isAdmin;

// bulk edit has a card for each of these, and nothing else
export const canBulkEdit = (status: AccountStatus | undefined) =>
    canEditGps(status) || canShareCategories(status);

// whether any page of the admin area is for them
export const canUseAdminArea = (status: AccountStatus | undefined) =>
    !!status?.isAdmin || canManageUsers(status) || canEditGps(status) || canEditPlaces(status);
