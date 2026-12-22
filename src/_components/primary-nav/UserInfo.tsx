import { Component, Show, useContext } from "solid-js";
import { useNavigate } from "@tanstack/solid-router";
import { DropdownMenu } from "@kobalte/core/dropdown-menu";

import { AuthContext } from "../../_contexts/AuthContext";
import { MediaBreakpointContext } from "../../_contexts/MediaBreakpointContext";

import Icon from "../icon/Icon";
import { logoutRoute } from "../../auth/_routeTree";

interface Props {
    showTitle: boolean;
}

/*
   Who is signed in, and the way out.

   A menu that opens on a press. It used to open on hover, over an element the
   keyboard could not reach, so without a pointer there was no way to log out.
*/
const UserInfo: Component<Props> = props => {
    const [authContext] = useContext(AuthContext);
    const [, { gteMd }] = useContext(MediaBreakpointContext);
    const navigate = useNavigate();

    // the name itself is hidden while the navigation is collapsed
    const label = () => {
        const name = authContext.user?.given_name;

        return name ? `${name} - Account` : "Account";
    };

    return (
        <DropdownMenu placement={gteMd() ? "right-start" : "bottom"}>
            <DropdownMenu.Trigger class="flex primary-nav-link cursor-pointer" aria-label={label()}>
                <Show
                    when={authContext.user?.picture}
                    fallback={<Icon classes="icon-[ic--round-person]" />}
                >
                    <img
                        src={authContext.user?.picture}
                        /* the button is named for whose it is, so this would say it twice */
                        alt=""
                        class="w-[29px] h-[29px] block rounded-full"
                    />
                </Show>
                <span
                    class={{
                        "ml-2": true,
                        "text-lg": true,
                        "font-bold": true,
                        "align-middle": true,
                        hidden: true,
                        "md:inline": props.showTitle
                    }}
                >
                    {authContext.user?.given_name}
                </span>
            </DropdownMenu.Trigger>

            <DropdownMenu.Portal>
                <DropdownMenu.Content class="z-50 min-w-48 bg-base-100 rounded-box p-1 elev-overlay">
                    <DropdownMenu.Item
                        class="flex items-center gap-2 px-3 py-2 text-body cursor-pointer rounded-field data-highlighted:bg-secondary data-highlighted:text-secondary-content outline-none"
                        onSelect={() => void navigate({ to: logoutRoute.to })}
                    >
                        <Icon classes="icon-[ic--round-logout]" />
                        Logout
                    </DropdownMenu.Item>
                </DropdownMenu.Content>
            </DropdownMenu.Portal>
        </DropdownMenu>
    );
};

export default UserInfo;
