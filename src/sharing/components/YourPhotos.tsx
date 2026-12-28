import { Component, Show } from "solid-js";

import PhotoPicker from "../../_media/PhotoPicker";
import { suspending } from "../../_contexts/api/_queryHooks";
import { useSubmissions, useUnfiledMedia } from "../../_contexts/api/sharing";
import { plural } from "../../_models/Sharing";

import Section from "../../_components/layout/Section";
import YourSubmissions from "./YourSubmissions";

/*
   The reader's photos that no category shows yet: on their way into somebody else's, turned
   down there, or in none. Apart from the categories, as the reader may not see the one a
   photo was meant for any longer.
*/
const YourPhotos: Component = () => {
    const submissions = suspending(useSubmissions());
    const unfiled = suspending(useUnfiledMedia());

    const yours = () => submissions.data.filter(s => s.isYours);

    return (
        <>
            <Show when={yours().length === 0 && unfiled.data.length === 0}>
                <p>
                    Nothing here. Photos you add to somebody else's category wait here until its
                    owner approves them.
                </p>
            </Show>

            <Show when={yours().length > 0}>
                <YourSubmissions submissions={yours()} />
            </Show>

            <Show when={unfiled.data.length > 0}>
                <Section title="In no category">
                    <p class="my-2 text-sm text-muted">
                        {plural(unfiled.data.length, "photo")} of yours that only you and the site's
                        admins can see. Open a category you may add to, and choose Add photos.
                    </p>
                    <PhotoPicker label="In no category" photos={unfiled.data} />
                </Section>
            </Show>
        </>
    );
};

export default YourPhotos;
