import type { LinkOptions, useLinkProps } from "@tanstack/solid-router";

type LinkPropsOptions = Parameters<typeof useLinkProps>[0];

// where a link goes - every one of them a key `useLinkProps` keeps off the anchor
/*
   `href` too: a link given as a built address rather than a route. Left off,
   such a link drew as "/" and called itself the current page. The router only
   acts on an `href` that is set, so an undefined one is no different from none.
*/
const DESTINATION_KEYS = [
    "to",
    "from",
    "params",
    "search",
    "hash",
    "state",
    "mask",
    "href"
] as const;

/*
   Options for `useLinkProps` whose destination follows a prop.

   A plain object with a getter per destination key, rather than
   `merge(() => props.link, ...)`. The router lists its options' keys once, as
   it sets the link up, and reads its `ref` from inside a ref callback; over a
   merge proxy with a function source both are reactive reads outside any
   tracking scope, which Solid 2 reports on every link. Here the key set is
   fixed and the values are read only where the router tracks them - its
   memos for the href and the active state - so a link whose destination
   changes still follows it.

   `rest` is copied with its property descriptors, so a getter in it - an
   `activeProps` that depends on a prop - stays one.
*/
export const followLink = (
    link: () => LinkOptions,
    rest: Omit<LinkPropsOptions, (typeof DESTINATION_KEYS)[number]>
): LinkPropsOptions => {
    const options = Object.defineProperties({}, Object.getOwnPropertyDescriptors(rest));

    for (const key of DESTINATION_KEYS) {
        Object.defineProperty(options, key, {
            get: () => link()[key],
            enumerable: true,
            configurable: true
        });
    }

    return options as LinkPropsOptions;
};
