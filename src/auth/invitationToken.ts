import { createTokenLink } from "./_tokenLink";

// a plain string for the readers outside the router - see LOGIN_PATH
export const INVITATION_PATH = "/auth/invitation";

export const {
    build: buildInvitationLink,
    take: takeInvitationLink,
    read: readInvitationToken,
    drop: dropInvitationToken
} = createTokenLink(INVITATION_PATH, "invitation-token");
