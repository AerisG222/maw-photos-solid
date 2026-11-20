import { Component, useContext } from "solid-js";
import { MediaBreakpointContext } from "../../_contexts/MediaBreakpointContext";

const ToolbarDivider: Component = () => {
    const [, { ltMd, gteMd }] = useContext(MediaBreakpointContext);

    const getClasses = () => ({
        divider: true,
        "my-1": true,
        "divider-horizontal": ltMd(),
        "mx-0": ltMd(),
        "mx-1": gteMd()
    });

    return <div class={getClasses()} />;
};

export default ToolbarDivider;
