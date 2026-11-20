import { createRoot, createSignal } from "solid-js";
import { INavigable } from "./INavigable";

/*
   One slideshow for the whole app, however many services are made for it.

   The timer is a plain variable, not a signal. Nothing draws it - it is only
   ever handed back to `clearInterval` - and it has to be read back the moment
   it is written: in Solid 2 a signal still answers with its old value until the
   frame ends, so a start and a stop in one frame would have cleared the old
   timer and left the new one running. Only whether it is playing is something
   the page shows, so that is the signal.
*/
let timer: number | undefined;
// in a root of its own: one slideshow for the page, owned by no component
const [playing, setPlaying] = createRoot(() => createSignal(false));

export class SlideshowService {
    constructor(
        private navigable: INavigable,
        // asked at each start, so a change in the settings reaches the next slideshow
        private displayDurationSeconds: () => number
    ) {}

    start = () => {
        if (timer !== undefined) {
            clearInterval(timer);
        }

        timer = window.setInterval(() => {
            if (this.navigable.isActiveMediaLast()) {
                this.stop();
                return;
            }

            this.navigable.moveNext();
        }, this.displayDurationSeconds() * 1000);

        setPlaying(true);
    };

    stop = () => {
        if (timer !== undefined) {
            clearInterval(timer);
            timer = undefined;
            setPlaying(false);
        }
    };

    // asks the timer rather than the signal, so two toggles in one frame stop where they started
    toggle = () => {
        if (timer !== undefined) {
            this.stop();
        } else {
            this.start();
        }
    };

    isPlaying = playing;
}
