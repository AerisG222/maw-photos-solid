import { Component, Show, useContext } from "solid-js";

import { AuthContext } from "../_contexts/AuthContext";

import BrandHeader from "../_components/brand/BrandHeader";
import { usePageTitle } from "../_components/layout/usePageTitle";

const Login: Component = () => {
    const [state, { login }] = useContext(AuthContext);

    usePageTitle(() => "Sign In");

    return (
        <>
            <main class="text-center">
                <BrandHeader />

                <p class="mb-4">Welcome to photos.mikeandwan.us!</p>

                <Show when={!state.isLoggedIn}>
                    <p>Please login first to use the application.</p>

                    <button
                        class="btn btn-primary btn-outline gap-2 mt-8"
                        type="submit"
                        onClick={() => login()}
                    >
                        <span class="icon-[ic--round-security]" /> Login
                    </button>
                </Show>

                <Show when={state.isLoggedIn}>
                    <p>You are already logged in.</p>
                    <p>Please use the navigation on the left to start browsing.</p>
                </Show>
            </main>
        </>
    );
};

export default Login;
