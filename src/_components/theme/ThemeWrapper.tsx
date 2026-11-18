import { ParentComponent, children } from "solid-js";

import { useAppSettingsContext } from "../../_contexts/settings/AppSettingsContext";
import { createSplitEffect } from "../../_reactivity/createSplitEffect";

const ThemeWrapper: ParentComponent = props => {
    const [, { resolvedTheme }] = useAppSettingsContext();
    const c = children(() => props.children);

    // keep <html> matching the wrapper so the document background (and anything
    // outside the app shell, e.g. overscroll) stays on-theme after a toggle
    createSplitEffect(resolvedTheme, theme => {
        document.documentElement.setAttribute("data-theme", theme);
        document.documentElement.style.colorScheme = theme;
    });

    return <div data-theme={resolvedTheme()}>{c()}</div>;
};

export default ThemeWrapper;
