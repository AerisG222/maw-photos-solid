/*
   The token of an invitation, kept while the browser goes to sign in and comes back. For this
   tab only, and gone when it closes. As signInToken.ts, which says more.
*/

// a plain string for the readers outside the router - see LOGIN_PATH
export const INVITATION_PATH = "/auth/invitation";

const KEY = "invitation-token";

export const dropInvitationToken = () => window.sessionStorage.removeItem(KEY);

export const readInvitationToken = () => window.sessionStorage.getItem(KEY) ?? undefined;

// after the `#`, which browsers do not send, so it is in no server's log
export const buildInvitationLink = (token: string) =>
    `${window.location.origin}${INVITATION_PATH}#${token}`;

// out of the address, and before anything renders, since signing in replaces it
export const takeInvitationLink = () => {
    const token = window.location.hash.slice(1);

    if (window.location.pathname === INVITATION_PATH && token) {
        window.sessionStorage.setItem(KEY, token);
        window.history.replaceState(undefined, "", INVITATION_PATH);
    }
};
