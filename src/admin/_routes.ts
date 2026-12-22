import { RouteDisplay } from "../_models/RouteDisplay";

// how the admin area and its pages show up in navigation - the routes are in _routeTree.tsx

export const adminData: RouteDisplay = {
    icon: "icon-[ic--round-storage]",
    name: "Data",
    tooltip: "Data Summary"
};

// which landmark types the Where card names
export const adminLandmarks: RouteDisplay = {
    icon: "icon-[ic--round-account-balance]",
    name: "Landmarks",
    tooltip: "Landmark Types"
};

export const admin: RouteDisplay = {
    icon: "icon-[ic--round-admin-panel-settings]",
    name: "Admin",
    helpText:
        "Look after the site as a whole: how much data there is, and how far the background jobs have got with it, and which kinds of landmark are named near a photo. Only administrators see this area."
};
