import {
    Component,
    createMemo,
    createSignal,
    onSettled,
    Show,
    createEffect,
    useContext
} from "solid-js";
import { Category } from "../../_models/Category";
import { MediaSettingsContext } from "../../_contexts/settings/MediaSettingsContext";
import { AppSettingsContext } from "../../_contexts/settings/AppSettingsContext";
import { ResolvedThemeIdType, ThemeDark } from "../../_models/Theme";
import { Media } from "../../_models/Media";
import { GpsCoordinate } from "../../_models/GpsCoordinate";
import { useGps } from "../../_contexts/api/media";
import { getGoogleMapsUrl } from "../../_models/utils/GpsUtils";

import ErrorMessage from "../../_components/error/ErrorMessage";
import Icon from "../../_components/icon/Icon";

interface Props {
    activeCategory: Category | undefined;
    activeMedia: Media | undefined;
}

// a map takes its color scheme only when made, so a new theme means a new map
const MinimapCard: Component<Props> = props => {
    const [, { resolvedTheme }] = useContext(AppSettingsContext);

    return (
        <Show when={resolvedTheme()} keyed>
            {theme => (
                <Minimap
                    activeCategory={props.activeCategory}
                    activeMedia={props.activeMedia}
                    theme={theme}
                />
            )}
        </Show>
    );
};

const Minimap: Component<Props & { theme: ResolvedThemeIdType }> = props => {
    const [media, { updateMedia }] = useContext(MediaSettingsContext);

    const gps = useGps(() => props.activeMedia!.id);
    const effectiveGps = createMemo(() => gps.data?.override ?? gps.data?.recorded);

    // made once the maps api has loaded, as the color scheme is one of its values
    const defaultMapOptions = () => ({
        controlSize: 24,
        center: { lat: 0, lng: 0 },
        fullscreenControl: false,
        mapTypeControl: true,
        mapId: "dd8322a8b42d6496",
        mapTypeId: media.mapType,
        zoom: media.mapZoom,
        // read once: a new theme makes a new map
        colorScheme:
            props.theme === ThemeDark ? google.maps.ColorScheme.DARK : google.maps.ColorScheme.LIGHT
    });

    const [initialized, setInitialized] = createSignal(false);
    const [loadError, setLoadError] = createSignal<unknown>();
    let el: HTMLDivElement | undefined;
    let map: google.maps.Map;
    let marker: google.maps.marker.AdvancedMarkerElement;

    async function initMap(): Promise<void> {
        const { Map } = await google.maps.importLibrary("maps");
        const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");

        if (el) {
            const options = defaultMapOptions();

            map = new Map(el, options);
            map.addListener("zoom_changed", () => {
                const zoom = map.getZoom();

                if (zoom !== undefined) {
                    updateMedia({ mapZoom: zoom });
                }
            });
            map.addListener("maptypeid_changed", () => {
                const mapType = map.getMapTypeId();

                if (mapType) {
                    updateMedia({ mapType });
                }
            });

            marker = new AdvancedMarkerElement({ map, position: options.center });

            setInitialized(true);
        }
    }

    const updateMap = (location: GpsCoordinate | undefined) => {
        if (location) {
            const pos = { lat: location.latitude, lng: location.longitude };

            map.setCenter(pos);
            marker.position = pos;
        } else {
            marker.position = null;
        }
    };

    // google's script asks again after a failure, so trying again is worth offering
    const start = () => {
        setLoadError(undefined);
        initMap().catch((err: unknown) => {
            console.error("Google Maps did not load:", err);
            setLoadError(() => err);
        });
    };

    onSettled(start);

    // without the map or without the location, there is nothing to draw
    const failure = () => loadError() ?? (gps.isError ? gps.error : undefined);

    // answered, and there is none - rather than not answered yet
    const isUnplaced = () => !failure() && !!gps.data && !effectiveGps();

    const retry = () => {
        if (loadError()) {
            start();
        }

        if (gps.isError) {
            void gps.refetch();
        }
    };

    /*
       Undefined until there is a map and an answer about the photo; after that,
       where it is, or no location at all. `updateMap` used to test the accessor
       itself for a location - always truthy - so a photo without one put the
       marker at 0,0 rather than hiding it.
    */
    createEffect(
        () => (initialized() && gps.data ? { location: effectiveGps() } : undefined),
        answer => {
            if (answer) {
                updateMap(answer.location);
            }
        }
    );

    return (
        <>
            <Show when={failure()}>
                <ErrorMessage title="Could not load the map" error={failure()} onRetry={retry} />
            </Show>

            <Show when={isUnplaced()}>
                <p class="text-sm text-muted">
                    No location for this {props.activeMedia?.type === "video" ? "video" : "photo"}.
                </p>
            </Show>

            <div class={["h-[320px] w-full", { hidden: !!failure() || isUnplaced() }]} ref={el} />

            {/* google maps itself, for street view, directions and the rest */}
            <Show when={effectiveGps()}>
                {gps => (
                    <a
                        href={getGoogleMapsUrl(gps())}
                        target="_blank"
                        rel="noopener noreferrer"
                        class="link link-primary mt-2 inline-flex items-center gap-1 text-sm"
                    >
                        Open in Google Maps
                        <Icon classes="icon-[ic--round-open-in-new]" />
                    </a>
                )}
            </Show>
        </>
    );
};

export default MinimapCard;
