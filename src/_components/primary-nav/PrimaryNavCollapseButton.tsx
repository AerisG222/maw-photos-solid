import { Component, useContext } from "solid-js";

import Icon from "../icon/Icon";
import Tooltip from "../tooltip/Tooltip";
import { AppSettingsContext } from "../../_contexts/settings/AppSettingsContext";

const PrimaryNavCollapseButton: Component = () => {
    const [settingsState, { toggleNavExpanded }] = useContext(AppSettingsContext);

    const collapseIconClass = () => {
        const classes = [
            "text-lg",
            "icon-[ic--round-keyboard-double-arrow-left]",
            "inline-block",
            "transition-transform",
            "duration-300",
            "ease-out"
        ];

        if (!settingsState.navExpanded) {
            classes.push("rotate-180");
        }

        return classes.join(" ");
    };

    return (
        <Tooltip
            as="button"
            content="Expand/Collapse Nav"
            aria-label="Expand/Collapse Nav"
            class="hidden md:block py-1 text-secondary hover:text-secondary-content hover:bg-secondary cursor-pointer transition-colors duration-150 ease-out"
            onClick={toggleNavExpanded}
        >
            <Icon classes={collapseIconClass()} />
        </Tooltip>
    );
};

export default PrimaryNavCollapseButton;
