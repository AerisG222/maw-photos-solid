import { Component, Show, omit } from "solid-js";
import { LinkOptions, useLinkProps } from "@tanstack/solid-router";

import { RouteDisplay } from "../../_models/RouteDisplay";
import { followLink } from "../../_router/followLink";

import Icon from "../icon/Icon";
import Tooltip from "../tooltip/Tooltip";

interface Props {
    route: RouteDisplay;
    // the area's entry point - built with `linkOptions`, so it is checked
    link: LinkOptions;
    showTitle: boolean;
    // how many things in there are waiting for the reader - nothing is drawn for none
    waiting?: number;
}

const PrimaryNavLink: Component<Props> = props => {
    const nameClass = () => ({
        "ml-2": true,
        "text-lg": true,
        "font-bold": true,
        "align-middle": true,
        hidden: true,
        "md:inline": props.showTitle
    });

    /*
       Beside the name where there is one. With only the icon showing - across the
       top of a phone, or down the side collapsed - it sits on the icon's corner,
       out of the flow, so a count never makes the bar wider.
    */
    const badgeClass = () =>
        props.showTitle
            ? "badge badge-neutral max-md:badge-xs max-md:absolute max-md:top-1 max-md:right-0 md:badge-sm md:ml-2 md:self-center"
            : "badge badge-neutral badge-xs absolute top-1 right-0";

    /*
       Lit anywhere inside the area, query string aside, and announced as the
       current page there too - the router sets `aria-current` along with the
       class, so the current area is not read out exactly like the other five.
    */
    const linkProps = useLinkProps(
        followLink(() => props.link, {
            class: "relative flex primary-nav-link",
            activeProps: { class: "text-primary-content bg-primary" },
            activeOptions: { includeSearch: false }
        })
    );

    const label = () => {
        const name = props.route.tooltip ?? props.route.name;

        return props.waiting ? `${name} (${props.waiting} waiting)` : name;
    };

    // an anchor's `type` is a hint nobody sets here, and the tooltip types it as a button's
    const anchorProps = omit(linkProps, "type");

    return (
        <Tooltip<"a"> as="a" {...anchorProps} content={label()} aria-label={label()}>
            <Icon classes={props.route.icon!} />
            <span class={nameClass()}>{props.route.name}</span>
            <Show when={props.waiting}>
                <span class={badgeClass()}>{props.waiting}</span>
            </Show>
        </Tooltip>
    );
};

export default PrimaryNavLink;
