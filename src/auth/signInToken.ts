/*
   What adds a sign-in to a user of this site, kept while the browser goes to
   sign in and comes back.

   A `link` was sent to them. A `code` was made here, for adding another way in
   to one's own account, and must never be taken from an address: somebody could
   then send theirs, and have the reader join - and upload to - their account.
   The API tells the two apart as well, so a code in a link is refused.

   Kept for this tab only, and gone when it closes.
*/
export interface SignInToken {
    kind: "link" | "code";
    token: string;
}

// a plain string for the readers outside the router - see LOGIN_PATH
export const ADD_SIGN_IN_PATH = "/auth/add-sign-in";

const KEY = "sign-in-token";

export const keepSignInToken = (token: SignInToken) =>
    window.sessionStorage.setItem(KEY, JSON.stringify(token));

export const dropSignInToken = () => window.sessionStorage.removeItem(KEY);

export const readSignInToken = (): SignInToken | undefined => {
    const kept = window.sessionStorage.getItem(KEY);

    return kept ? (JSON.parse(kept) as SignInToken) : undefined;
};

// after the `#`, which browsers do not send, so it is in no server's log
export const buildSignInLink = (token: string) =>
    `${window.location.origin}${ADD_SIGN_IN_PATH}#${token}`;

/*
   Moves the token of a link that was opened out of the address, where it would
   be left in the history and in anything copied from there. Before anything
   renders, since signing in replaces the address.
*/
export const takeSignInLink = () => {
    const token = window.location.hash.slice(1);

    if (window.location.pathname === ADD_SIGN_IN_PATH && token) {
        keepSignInToken({ kind: "link", token });
        window.history.replaceState(undefined, "", ADD_SIGN_IN_PATH);
    }
};
