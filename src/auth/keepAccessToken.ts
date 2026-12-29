import { createTokenLink } from "./_tokenLink";

// where somebody looking through a view only link goes to keep what it shows them. The token is
// the link's own
export const KEEP_ACCESS_PATH = "/auth/keep-access";

export const {
    build: buildKeepAccessLink,
    take: takeKeepAccessLink,
    read: readKeepAccessToken,
    drop: dropKeepAccessToken
} = createTokenLink(KEEP_ACCESS_PATH, "keep-access-token");
