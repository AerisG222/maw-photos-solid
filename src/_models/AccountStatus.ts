export interface AccountStatus {
    status: "active" | "inactive";
    isAdmin: boolean;
    // everything they may do, as codes - all of them for an admin. Missing from an
    // API older than this, where only admins may do anything
    permissions?: readonly string[];
}

const ManageUsers = "user:manage";

export const canManageUsers = (status: AccountStatus | undefined) =>
    !!status?.permissions?.includes(ManageUsers);

// whether any page of the admin area is for them
export const canUseAdminArea = (status: AccountStatus | undefined) =>
    !!status?.isAdmin || canManageUsers(status);
