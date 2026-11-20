import { Component, Show } from "solid-js";

import { Person } from "../../_models/Person";
import Icon from "../icon/Icon";

interface Props {
    person: Pick<Person, "name" | "preferredFaceUrl">;
    // a Tailwind width, such as `w-8`; daisyUI keeps the avatar square
    size: string;
    // empty where the name is printed beside the face, and saying it again would only repeat it
    alt?: string;
    title?: string;
}

/*
   A person's face, round, or a silhouette for someone without one.

   daisyUI's avatar, so a group of them (`avatar-group`) overlaps with each
   face ringed in the page's color, and a count such as "+3" can stand in the
   same row as an `avatar-placeholder`.
*/
const PersonAvatar: Component<Props> = props => (
    <Show
        when={props.person.preferredFaceUrl}
        fallback={
            <div class="avatar avatar-placeholder shrink-0" title={props.title}>
                <div class={`${props.size} rounded-full bg-base-300 text-base-content/50`}>
                    <Icon classes="icon-[ic--round-person]" />
                </div>
            </div>
        }
    >
        <div class="avatar shrink-0" title={props.title}>
            <div class={`${props.size} rounded-full`}>
                <img
                    src={props.person.preferredFaceUrl!}
                    alt={props.alt ?? props.person.name}
                    loading="lazy"
                />
            </div>
        </div>
    </Show>
);

export default PersonAvatar;
