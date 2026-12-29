/*
   The address of a view only link. What opens it comes after the `#`, which browsers do not
   send to servers, so it is in no log. It stays in the address, unlike an invitation's, as a
   link is for opening again.
*/
export const LINK_PATH = "/shared";

export const buildViewOnlyLink = (token: string) =>
    `${window.location.origin}${LINK_PATH}#${token}`;

export const isViewOnlyLink = () => window.location.pathname === LINK_PATH;

export const readLinkToken = () => window.location.hash.slice(1) || undefined;
