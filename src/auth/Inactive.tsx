import { Component } from "solid-js";

import BrandHeader from "../_components/brand/BrandHeader";
import { usePageTitle } from "../_components/layout/usePageTitle";

/*
   For somebody who signed in and has not been let in. That takes an invitation, or an
   admin who knows them, so this does not suggest that anything is on its way.
*/
const Inactive: Component = () => {
    usePageTitle(() => "By Invitation");

    return (
        <>
            <main class="text-center">
                <BrandHeader />

                <p class="mb-8 max-w-130 mx-auto">
                    photos.mikeandwan.us is where our family and friends share photos and videos,
                    and is by invitation only.
                </p>

                <p class="mb-8 max-w-130 mx-auto text-info">
                    You are signed in, but this account has not been let in. If you were sent a
                    link, open it again and sign in from there.
                </p>

                <p class="my-16 max-w-130 italic mx-auto">
                    If you know us and think you should be here, please{" "}
                    <a
                        class="text-secondary"
                        target="_blank"
                        rel="noopener noreferrer"
                        href="mailto:webmaster@mikeandwan.us?subject=photos.mikeandwan.us account activation"
                    >
                        send a note
                    </a>{" "}
                    to say who you are.
                </p>
            </main>
        </>
    );
};

export default Inactive;
