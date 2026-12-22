import { Component, Show, useContext } from "solid-js";
import { Link } from "@tanstack/solid-router";

import { AuthContext } from "../_contexts/AuthContext";

import BrandHeader from "../_components/brand/BrandHeader";
import { usePageTitle } from "../_components/layout/usePageTitle";
import { loginRoute } from "./_routeTree";

const Logout: Component = () => {
    const [authContext, { logout }] = useContext(AuthContext);

    if (authContext.isLoggedIn) {
        void logout();
    }

    usePageTitle(() => "Signed Out");

    return (
        <>
            <main class="text-center">
                <BrandHeader />

                <Show when={!authContext.isLoggedIn}>
                    <p class="font-bold mb-8">You have logged out!</p>
                </Show>

                <p>
                    If you would like to return photos.mikeandwan.us, please{" "}
                    <Link to={loginRoute.to} class="link text-secondary">
                        login
                    </Link>
                    .
                </p>
            </main>
        </>
    );
};

export default Logout;
