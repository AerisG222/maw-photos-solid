import { Accessor, createContext, ParentComponent } from "solid-js";
import { createPrefersDark } from "@solid-primitives/media";

import { ResolvedThemeIdType, getToggledTheme, resolveTheme } from "../../_models/Theme";
import { AppSettingsState, defaultAppSettings } from "./_state";
import { loadMigrated } from "./_migrate";
import { KEY_SETTINGS_V2_APP } from "./_storage";
import { createPersistedStore } from "./_persisted";

export type { AppSettingsState } from "./_state";
export { defaultAppSettings } from "./_state";

export type AppSettingsContextValue = [
    state: AppSettingsState,
    actions: {
        // what `data-theme` should be right now - `system` resolved against the os
        resolvedTheme: Accessor<ResolvedThemeIdType>;
        updateApp: (change: Partial<AppSettingsState>) => void;
        toggleTheme: () => void;
        toggleNavExpanded: () => void;
        toggleToolbarLabels: () => void;
    }
];

export const AppSettingsContext = createContext<AppSettingsContextValue>();

export const AppSettingsProvider: ParentComponent = props => {
    const [state, updateApp] = createPersistedStore(
        KEY_SETTINGS_V2_APP,
        loadMigrated(KEY_SETTINGS_V2_APP, defaultAppSettings)
    );

    /*
       Followed rather than read once: someone on `system` who changes their
       operating system's appearance should see this follow without reloading.
       jsdom has no matchMedia, so a test answers light.
    */
    const systemDark = typeof window.matchMedia === "function" ? createPrefersDark() : () => false;

    const resolvedTheme = () => resolveTheme(state.theme, systemDark());

    const toggleTheme = () => updateApp({ theme: getToggledTheme(resolvedTheme()) });
    const toggleNavExpanded = () => updateApp({ navExpanded: !state.navExpanded });
    const toggleToolbarLabels = () => updateApp({ showToolbarLabels: !state.showToolbarLabels });

    return (
        <AppSettingsContext
            value={[
                state,
                {
                    resolvedTheme,
                    updateApp,
                    toggleTheme,
                    toggleNavExpanded,
                    toggleToolbarLabels
                }
            ]}
        >
            {props.children}
        </AppSettingsContext>
    );
};
