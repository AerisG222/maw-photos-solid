/*
   A link to one of the pages here that carries a token, kept while the browser goes to sign in
   and comes back. For this tab only, and gone when it closes. As signInToken.ts, which says
   more, and keeps what kind it is as well.
*/
export const createTokenLink = (path: string, key: string) => ({
    // after the `#`, which browsers do not send, so it is in no server's log
    build: (token: string) => `${window.location.origin}${path}#${token}`,

    // out of the address, and before anything renders, since signing in replaces it
    take: () => {
        const token = window.location.hash.slice(1);

        if (window.location.pathname === path && token) {
            window.sessionStorage.setItem(key, token);
            window.history.replaceState(undefined, "", path);
        }
    },

    read: () => window.sessionStorage.getItem(key) ?? undefined,
    drop: () => window.sessionStorage.removeItem(key)
});
