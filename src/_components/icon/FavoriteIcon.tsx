import { Component, createEffect, createMemo, createSignal } from "solid-js";

import { Uuid } from "../../_models/Uuid";
import { favoritePulseFor, takeFavoritePulse } from "./_favoritePulse";

import Icon from "./Icon";

interface Props {
    isFavorite: boolean;
    // the item this heart represents; without it the icon simply never pops
    subjectId?: Uuid;
    extraClasses?: string;
}

const FavoriteIcon: Component<Props> = props => {
    const [popping, setPopping] = createSignal(false);

    /*
       The click's, as the change is shown then - see favoriteMutationOptions.
       A memo, so a pulse wakes only the heart it is for rather than every
       heart on the page.
    */
    const myPulse = createMemo(() => favoritePulseFor(props.subjectId));

    createEffect(myPulse, pulse => {
        if (takeFavoritePulse(pulse)) {
            setPopping(true);
        }
    });

    const favoriteIconClass = () => {
        const klass = [];

        if (props.isFavorite) {
            klass.push("icon-[ic--round-favorite]");
            // klass.push("hover:icon-[ic--round-favorite-border]");
        } else {
            klass.push("icon-[ic--round-favorite-border]");
            // klass.push("hover:icon-[ic--round-favorite]");
        }

        if (props.extraClasses) {
            klass.push(props.extraClasses);
        }

        return klass.join(" ");
    };

    return (
        // the animation lives on a wrapper so `onAnimationEnd` can clear the
        // class, which is what lets a repeat save restart the animation
        <span
            class={{ "inline-block": true, "align-middle": true, "heart-pop": popping() }}
            onAnimationEnd={() => setPopping(false)}
        >
            <Icon classes={favoriteIconClass()} />
        </span>
    );
};

export default FavoriteIcon;
