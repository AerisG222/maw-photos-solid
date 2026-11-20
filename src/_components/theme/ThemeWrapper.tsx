import { ParentComponent, children, createEffect, useContext } from "solid-js";

import { AppSettingsContext } from "../../_contexts/settings/AppSettingsContext";

const ThemeWrapper: ParentComponent = props => {
    const [, { resolvedTheme }] = useContext(AppSettingsContext);
    const c = children(() => props.children);

    // keep <html> matching the wrapper so the document background (and anything
    // outside the app shell, e.g. overscroll) stays on-theme after a toggle
    createEffect(resolvedTheme, theme => {
        document.documentElement.setAttribute("data-theme", theme);
        document.documentElement.style.colorScheme = theme;
    });

    return <div data-theme={resolvedTheme()}>{c()}</div>;
};

export default ThemeWrapper;
