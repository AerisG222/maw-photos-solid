import { Component, Show, useContext } from "solid-js";
import { Link } from "@tanstack/solid-router";

import { AuthContext } from "../../_contexts/AuthContext";

import Icon from "../icon/Icon";
import { logoutRoute } from "../../auth/_routeTree";

interface Props {
    showTitle: boolean;
}

const UserInfo: Component<Props> = props => {
    const [authContext] = useContext(AuthContext);

    return (
        <>
            <div class="dropdown dropdown-bottom dropdown-center md:dropdown-right md:dropdown-start dropdown-hover cursor-pointer">
                <div class="flex primary-nav-link" role="button">
                    <Show
                        when={authContext.user?.picture}
                        fallback={<Icon classes="icon-[ic--round-person]" />}
                    >
                        <img
                            src={authContext.user?.picture}
                            /* the name is right beside it, so this would say it twice */
                            alt=""
                            class="w-[29px] h-[29px] block rounded-full cursor-pointer"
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
                </div>

                <ul class="menu dropdown-content bg-base-300 rounded z-1 w-52 p-2 shadow">
                    <li>
                        <Link
                            class="cursor-pointer hover:bg-primary hover:text-primary-content"
                            to={logoutRoute.to}
                        >
                            <Icon classes="icon-[ic--round-logout]" />
                            <span>Logout</span>
                        </Link>
                    </li>
                </ul>
            </div>
        </>
    );
};

export default UserInfo;
