import { RouteDisplay } from "../_models/RouteDisplay";

// how the sharing area and its pages show up in navigation - the routes are in _routeTree.tsx

export const sharingPhotos: RouteDisplay = {
    icon: "icon-[ic--round-photo-library]",
    name: "Photos",
    tooltip: "Your Photos"
};

export const sharingGroups: RouteDisplay = {
    icon: "icon-[ic--round-groups]",
    name: "Groups",
    tooltip: "Your Groups"
};

export const sharingInvitations: RouteDisplay = {
    icon: "icon-[ic--round-mail]",
    name: "Invitations",
    tooltip: "Invitations"
};

export const sharingLinks: RouteDisplay = {
    icon: "icon-[ic--round-link]",
    name: "Links",
    tooltip: "View Only Links"
};

export const sharing: RouteDisplay = {
    icon: "icon-[ic--round-folder-shared]",
    name: "Sharing",
    helpText:
        "Put the people who should see your categories in a group, and send a link to anybody who is not here yet. What you add to somebody else's category is here too, until its owner approves it."
};
