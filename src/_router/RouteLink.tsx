import { omit } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Link, LinkComponentProps, LinkOptions } from "@tanstack/solid-router";

import { followLink } from "./followLink";

// `link` is also an HTML attribute (an experimental one), so it is taken off
type Props = Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "link"> & {
    // where it goes - built with `linkOptions` or a service's link builder
    link: LinkOptions;
};

/*
   The router's `Link`, for a destination held as one object.

   `<Link {...props.link}>` compiles to a merge whose source is a function, and
   router 2 lists and reads its props once as it sets the link up - and again
   from its ref callback - outside any tracking scope, which Solid 2 reports on
   every link drawn. Here the destination is a fixed set of getters
   (`followLink`), spread as a plain object, so its values are read only where
   the router tracks them and a link whose destination changes still follows it.
*/
const RouteLink = (props: Props): JSX.Element => {
    const rest = omit(props, "link");
    // eslint-disable-next-line solid/reactivity -- read inside the router's own tracked memos, see followLink
    const destination = followLink(() => props.link, {});

    return <Link {...(rest as LinkComponentProps)} {...destination} />;
};

export default RouteLink;
