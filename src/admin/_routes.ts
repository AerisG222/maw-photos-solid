import { RouteDisplay } from "../_models/RouteDisplay";

// how the admin area and its pages show up in navigation - the routes are in _routeTree.tsx

export const adminData: RouteDisplay = {
    icon: "icon-[ic--round-storage]",
    name: "Data",
    tooltip: "Data Summary"
};

// what becomes of uploaded files
export const adminProcessing: RouteDisplay = {
    icon: "icon-[ic--round-settings-suggest]",
    name: "Processing",
    tooltip: "Processing of Uploads"
};

// which landmark types the Where card names
export const adminLandmarks: RouteDisplay = {
    icon: "icon-[ic--round-account-balance]",
    name: "Landmarks",
    tooltip: "Landmark Types"
};

// categories whose overrides may have reached photos they were not meant for
export const adminGpsOverrides: RouteDisplay = {
    icon: "icon-[ic--round-wrong-location]",
    name: "GPS",
    tooltip: "GPS Overrides to Review"
};

export const adminUsers: RouteDisplay = {
    icon: "icon-[ic--round-manage-accounts]",
    name: "Users",
    tooltip: "Users"
};

export const adminGroups: RouteDisplay = {
    icon: "icon-[ic--round-groups]",
    name: "Groups",
    tooltip: "Site Groups"
};

export const adminRoles: RouteDisplay = {
    icon: "icon-[ic--round-key]",
    name: "Roles",
    tooltip: "Roles"
};

export const admin: RouteDisplay = {
    icon: "icon-[ic--round-admin-panel-settings]",
    name: "Admin",
    helpText:
        "Look after the site as a whole: how much data there is, and how far the background jobs have got with it, whether what people upload is being processed, which kinds of landmark are named near a photo or video, which GPS overrides may have been a mistake, and who may use the site. People are put in groups, which decide what they can see, and given roles, which decide what they can do. Only administrators see all of this area; somebody who manages users sees that part of it."
};
