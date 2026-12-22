/*
   Google's loader for the Maps API, which gives `google.maps.importLibrary`
   before any of Maps has been fetched: the first call to it adds Google's
   script, and that script puts the real one in its place.

   Google's own version is an inline script for the page. Written here instead,
   it needs no exception in the content security policy, which then allows the
   theme script in index.html by its hash and no other inline script at all.
*/
// in the browser for anyone to read either way: what protects it is the sites it is limited to
const KEY = "AIzaSyA50h7G5fm_83lh460EnOdabUC9zU8XF7A";
const CALLBACK = "__ib__";

type ImportLibrary = (name: string, ...rest: unknown[]) => Promise<unknown>;

interface MapsNamespace {
    importLibrary?: ImportLibrary;
    [CALLBACK]?: () => void;
}

export const installMapsLoader = () => {
    const root = window as unknown as { google?: { maps?: MapsNamespace } };
    const google = (root.google ??= {});
    const maps = (google.maps ??= {});

    if (maps.importLibrary) {
        return;
    }

    const libraries = new Set<string>();
    let loading: Promise<void> | undefined;

    const load = () =>
        (loading ??= new Promise((resolve, reject) => {
            // a moment later, so the libraries asked for together go out as one request
            queueMicrotask(() => {
                const script = document.createElement("script");
                const query = new URLSearchParams({
                    libraries: [...libraries].join(","),
                    key: KEY,
                    v: "weekly",
                    callback: `google.maps.${CALLBACK}`
                });

                maps[CALLBACK] = resolve;
                script.src = `https://maps.googleapis.com/maps/api/js?${query}`;
                script.onerror = () => {
                    // forgotten, so the next map to be opened tries again
                    loading = undefined;
                    script.remove();
                    reject(new Error("The Google Maps JavaScript API could not load."));
                };

                document.head.append(script);
            });
        }));

    maps.importLibrary = async (name, ...rest) => {
        libraries.add(name);
        await load();

        // google's own by now
        return maps.importLibrary!(name, ...rest);
    };
};
