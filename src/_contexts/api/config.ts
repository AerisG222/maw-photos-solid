import { useContext } from "solid-js";
import { useQuery } from "./_queryHooks";

import { Scale } from "../../_models/Scale";
import { AuthContext } from "../AuthContext";
import { WindowSizeContext } from "../WindowSizeContext";
import { scalesQueryOptions } from "./_configQueries";

/*
   The sizes a photo can be shown at full view, for the window as it is now:
   every size no larger than the window, plus the next one up where the window
   is close enough to it that it would still be wanted.

   Read from the cached list of sizes, which BootGate has already waited for, so
   the answer is there from the first read.
*/
export const useScalesForMain = () => {
    const [, { getToken }] = useContext(AuthContext);
    const [windowSize] = useContext(WindowSizeContext);
    const scales = useQuery(() => scalesQueryOptions(getToken));

    const shouldIncludePriorScale = (scale: Scale) => {
        const threshold = 0.2;

        return (
            windowSize.height / scale.height > threshold &&
            windowSize.width / scale.width > threshold
        );
    };

    return () => {
        const results: Scale[] = [];
        let priorScale: Scale | undefined;

        for (const scale of scales.data ?? []) {
            if (scale.fillsDimensions || scale.code === "src") {
                continue;
            }

            if (scale.height > windowSize.height && scale.width > windowSize.width) {
                priorScale = scale;
                continue;
            }

            if (priorScale && shouldIncludePriorScale(scale)) {
                results.push(priorScale);
                priorScale = undefined;
            }

            results.push(scale);
        }

        return results;
    };
};
