import { Component } from "solid-js";

const ViewApplication: Component = () => {
    return (
        <>
            <h1 class="head1">Release Notes</h1>

            <h3 class="head3">
                <span class="version">v6.4.0</span> : <span class="date">2026-12-24</span>
            </h3>
            <p>For admins, help finding and clearing GPS overrides set by mistake:</p>
            <ul class="list-inside list-disc mb-4">
                <li>
                    List the categories where an override replaced a photo's original location, and
                    how far it moved
                </li>
                <li>
                    Mark photos in bulk edit with an original location, an override or both, and
                    show how far apart they are
                </li>
                <li>Copy either location by clicking its pin</li>
                <li>Show only the overrides that replaced an original location</li>
                <li>
                    Group photos that share an override, furthest moved first, and select the ones
                    from far away
                </li>
            </ul>

            <h3 class="head3">
                <span class="version">v6.3.0</span> : <span class="date">2026-12-22</span>
            </h3>
            <p>Fewer surprises when saving, and easier to use from the keyboard:</p>
            <ul class="list-inside list-disc mb-4">
                <li>
                    Show a saved favorite everywhere the photo or category is listed, including
                    places
                </li>
                <li>
                    Say so when a comment, a location, or the people in a clan could not be saved
                </li>
                <li>Log out, and open the account menu, from the keyboard</li>
                <li>
                    Name every page in its browser tab, and more of the controls for screen readers
                </li>
                <li>Find categories when searching for text with &amp;, #, + or %</li>
                <li>Save with Enter when setting a photo's location or who can see it</li>
                <li>
                    Offer to try again when a map does not load, and stop sign-in from looping on an
                    error
                </li>
                <li>For admins, a new area with the state of the data and the landmark types</li>
                <li>A number of other fixes, and tighter security settings</li>
                <li>Update dependencies</li>
            </ul>

            <h3 class="head3">
                <span class="version">v6.2.0</span> : <span class="date">2026-12-21</span>
            </h3>
            <p>Landmarks nearby, and easier ways around places:</p>
            <ul class="list-inside list-disc mb-4">
                <li>Show landmarks near where a photo was taken, with a Wikipedia overview</li>
                <li>Open a place's photos straight from its card, without drilling down</li>
                <li>
                    For admins, change a place from a menu on its card or in the breadcrumb,
                    replacing the Edit mode
                </li>
                <li>For admins, review which landmark types are shown or hidden</li>
                <li>Keep a photo's checkbox in step with whether it is selected in bulk edit</li>
                <li>Update dependencies</li>
            </ul>

            <h3 class="head3">
                <span class="version">v6.1.0</span> : <span class="date">2026-12-11</span>
            </h3>
            <p>Place merging both ways, and a few fixes:</p>
            <ul class="list-inside list-disc mb-4">
                <li>
                    When merging places, choose whether this place goes into another or another
                    comes into it
                </li>
                <li>Keep the EXIF details on the photo shown when stepping back and forth</li>
                <li>Announce dialogs to screen readers as dialogs rather than alerts</li>
                <li>Update dependencies</li>
            </ul>

            <h3 class="head3">
                <span class="version">v6.0.1</span> : <span class="date">2026-12-06</span>
            </h3>
            <p>A faster start, and keeping things up to date:</p>
            <ul class="list-inside list-disc mb-4">
                <li>
                    Open about a second sooner after signing in, with a loading indicator meanwhile
                </li>
                <li>Update Solid, the sign-in library, and other dependencies</li>
            </ul>

            <h3 class="head3">
                <span class="version">v6.0.0</span> : <span class="date">2026-11-29</span>
            </h3>
            <p>A new foundation, and a smoother experience on top of it:</p>
            <ul class="list-inside list-disc mb-4">
                <li>
                    Move to Solid 2, along with the next versions of the router and data libraries
                </li>
                <li>
                    Show a favorite as soon as it is clicked, with a message if it could not be
                    saved
                </li>
                <li>
                    Step through photos with the arrow keys, play a slideshow, and favorite while in
                    fullscreen, with a slideshow button alongside the way out
                </li>
                <li>Close only a dialog, not the photo behind it, when pressing Escape</li>
                <li>Show loading and error states the same way everywhere, with a way to retry</li>
                <li>Draw long listings and bulk edit more quickly</li>
                <li>
                    Refresh avatars, breadcrumbs, map cluster counts, loading placeholders, and GPS
                    validation messages
                </li>
                <li>A number of other fixes and improvements</li>
                <li>Update dependencies</li>
            </ul>

            <h3 class="head3">
                <span class="version">v5.4.0</span> : <span class="date">2026-11-02</span>
            </h3>
            <p>Improve settings per area:</p>
            <ul class="list-inside list-disc mb-4">
                <li>Remember filter and shuffle settings per area</li>
                <li>Update settings pages accordingly</li>
            </ul>

            <h3 class="head3">
                <span class="version">v5.3.0</span> : <span class="date">2026-10-31</span>
            </h3>
            <p>Easier browsing, filtering, and a more consistent look:</p>
            <ul class="list-inside list-disc mb-4">
                <li>Automatically load more media as you scroll</li>
                <li>Add a Filters menu to page headers and add new filter options</li>
                <li>Keep page headings in view while scrolling</li>
                <li>Return to where you were on a page when going back</li>
                <li>Go back from a category in one step, even after viewing many photos</li>
                <li>Remove page transitions, which could cause a white flash</li>
                <li>Make headers, content widths, spacing, and font sizes consistent</li>
                <li>Show a message when a search finds nothing</li>
                <li>Improve Stats on phones and size the treemap to fit the screen</li>
                <li>A number of other fixes and improvements</li>
                <li>Update dependencies</li>
            </ul>

            <h3 class="head3">
                <span class="version">v5.2.1</span> : <span class="date">2026-10-21</span>
            </h3>
            <p>A few fixes and admin enhancements:</p>
            <ul class="list-inside list-disc mb-4">
                <li>Keep your place in a category when closing a photo with the Inspector open</li>
                <li>Easily find next/prev media in bulk edit that is missing GPS information</li>
                <li>
                    Highlight selected photos in bulk edit and show how many are actively selected
                </li>
                <li>Update dependencies</li>
            </ul>

            <h3 class="head3">
                <span class="version">v5.2.0</span> : <span class="date">2026-10-18</span>
            </h3>
            <p>Faster navigation:</p>
            <ul class="list-inside list-disc mb-4">
                <li>Rework page navigation for quicker and more reliable page changes</li>
                <li>
                    Start loading a page's data as soon as it is opened, rather than one piece after
                    another
                </li>
                <li>Begin loading a page when hovering over a link to it</li>
                <li>
                    Load the next and previous photos ahead of time, so stepping through photos and
                    slideshows are quicker
                </li>
                <li>
                    Show the year and category links sooner for photos in Random and the people and
                    place feeds
                </li>
                <li>Remove an empty gap at the top of the toolbar in Random</li>
            </ul>

            <h3 class="head3">
                <span class="version">v5.1.0</span> : <span class="date">2026-10-09</span>
            </h3>
            <p>Improved map view:</p>
            <ul class="list-inside list-disc mb-4">
                <li>Show each photo on the map as a small thumbnail rather than a pin</li>
                <li>Group nearby photos into a single marker showing how many it holds</li>
                <li>Click a group to see all of its photos and choose one</li>
                <li>Preview a larger version of the selected photo or video right on the map</li>
                <li>Highlight the photo or group being shown in the popup</li>
                <li>Add a button to fit every photo in view</li>
                <li>
                    Optionally show the trip path, joining the photos in order with a color that
                    runs from start to end
                </li>
                <li>Follow the light or dark theme on the map and minimap</li>
                <li>Open a photo's location in Google Maps from the map popup or the minimap</li>
                <li>
                    Fix next, previous, and the slideshow on the map when the current media has no
                    GPS data
                </li>
            </ul>

            <h3 class="head3">
                <span class="version">v5.0.4</span> : <span class="date">2026-10-09</span>
            </h3>
            <p>Minor admin enhancements:</p>
            <ul class="list-inside list-disc mb-4">
                <li>Allow shift-click within bulk edit to select continguous range of media</li>
                <li>
                    Provide way to copy GPS from other media in the metadata editor or bulk edit
                    screens
                </li>
            </ul>

            <h3 class="head3">
                <span class="version">v5.0.3</span> : <span class="date">2026-10-07</span>
            </h3>
            <p>Minor tweaks:</p>
            <ul class="list-inside list-disc mb-4">
                <li>
                    Do not show the bulk edit toolbar button for non-admins as they can't visit that
                    screen
                </li>
                <li>Expose some additional capabilities for administrators</li>
            </ul>

            <h3 class="head3">
                <span class="version">v5.0.2</span> : <span class="date">2026-10-04</span>
            </h3>
            <p>Minor tweaks:</p>
            <ul class="list-inside list-disc mb-4">
                <li>Allow an admin to clear GPS overrides for media and in bulk</li>
            </ul>

            <h3 class="head3">
                <span class="version">v5.0.1</span> : <span class="date">2026-10-03</span>
            </h3>
            <p>Minor tweaks:</p>
            <ul class="list-inside list-disc mb-4">
                <li>Correct bulk edit to only update media that are shown</li>
                <li>Bump dependencies</li>
            </ul>

            <h3 class="head3">
                <span class="version">v5.0.0</span> : <span class="date">2026-09-19</span>
            </h3>
            <p>Major redesign of the application:</p>
            <ul class="list-inside list-disc mb-4">
                <li>A refreshed look, with one consistent style across every listing</li>
                <li>
                    Open photos right on the grid - the separate detail and fullscreen views are
                    gone, press f to fill the screen, and older links still work
                </li>
                <li>
                    A new Inspector panel brings comments, EXIF, the histogram, the map, and
                    adjustments to wherever a photo is open
                </li>
                <li>
                    New Who and Where cards show the people in a photo and the places it was taken,
                    each linking to more media
                </li>
                <li>Zoom and pan photos with a pinch, the scroll wheel, or by dragging</li>
                <li>Smooth transitions between the grid and an open photo</li>
                <li>
                    New keys: Esc closes the open photo and h favorites it - press ? to see every
                    shortcut
                </li>
                <li>Tooltips now show each control's shortcut key, including on keyboard focus</li>
                <li>Every view is now available on phones</li>
                <li>Recent searches are remembered on each device</li>
                <li>
                    Random photos now load more only when asked, or as a slideshow nears the end
                </li>
                <li>
                    Share sends the photo itself on devices that support it, and downloads and
                    sharing live together in the ⋮ menu
                </li>
                <li>Large listings are faster, drawing only what is on screen</li>
                <li>
                    Simpler settings: thumbnails always show in full color, and the density and
                    badge options have been removed
                </li>
                <li>Accessibility improvements throughout</li>
                <li>Numerous fixes and dependency updates</li>
            </ul>

            <h3 class="head3">
                <span class="version">v4.5.0</span> : <span class="date">2026-09-05</span>
            </h3>
            <p>Add new section to browse media by places</p>
            <ul class="list-inside list-disc mb-4">
                <li>Traverse places and view media or categories from there</li>
            </ul>

            <h3 class="head3">
                <span class="version">v4.4.0</span> : <span class="date">2026-08-28</span>
            </h3>
            <p>Additional improvements to the people section</p>
            <ul class="list-inside list-disc mb-4">
                <li>Add ability to view categories for a person or clan, not just their media</li>
                <li>
                    Improve toolbar layout in the people area so most important actions appear first
                </li>
                <li>
                    Improved consistency when requesting more media as there is now a dedicated
                    toolbar button to load more, rather than a button at the bottom of some screens
                </li>
                <li>Other minor tweaks and improvements</li>
            </ul>

            <h3 class="head3">
                <span class="version">v4.3.0</span> : <span class="date">2026-08-23</span>
            </h3>
            <p>Major update: Add new section to browse media by individuals</p>
            <ul class="list-inside list-disc mb-4">
                <li>Choose a person and view media they are in</li>
                <li>Favorite the people you look for most to keep them at the top of the list</li>
                <li>Build a clan, like "the kids", and browse media that contains any of them</li>
                <li>
                    Randomize photos for selected people or clans, or filter to just include media
                    you marked as favorites
                </li>
                <li>Show names of known people with a border around their face</li>
                <li>Several other UI improvements and fixes</li>
                <li>Numerous dependency updates</li>
            </ul>

            <h3 class="head3">
                <span class="version">v4.2.0</span> : <span class="date">2026-07-25</span>
            </h3>
            <p>Set Claude loose for more improvements:</p>
            <ul class="list-inside list-disc mb-4">
                <li>Add some animation and other UI polish</li>
                <li>Improve error messaging under more situations</li>
                <li>Update to support api versioning on the backend</li>
                <li>Further optimize production build</li>
                <li>Improve use of Tanstack Query</li>
                <li>Update dependencies</li>
            </ul>

            <h3 class="head3">
                <span class="version">v4.1.0</span> : <span class="date">2026-07-06</span>
            </h3>
            <p>Set Claude loose on my podunk codebase:</p>
            <ul class="list-inside list-disc mb-4">
                <li>
                    Make the service worker more efficient by caching access token and coalescing
                    concurrent requests
                </li>
                <li>Cleanup html/css grid layout to improve composability</li>
                <li>Improve typings and fix most lint issues</li>
                <li>
                    Improve stats to reuse the treemap chart rather than rebuilding it when filters
                    change
                </li>
                <li>Do less work when building histograms</li>
                <li>Use gmp-click rather than standard click in google maps for markers</li>
                <li>Fix the close icon in google maps</li>
                <li>Improve font loading performance by loading in html</li>
                <li>Update dependencies</li>
            </ul>

            <h3 class="head3">
                <span class="version">v4.0.2</span> : <span class="date">2026-03-21</span>
            </h3>
            <p>Minor enhancements:</p>
            <ul class="list-inside list-disc mb-4">
                <li>Add option to show media types in category and media itself</li>
                <li>
                    Toolbar buttons that toggle behavior now set a background color to reinforce
                    when they are active
                </li>
                <li>Update dependencies</li>
            </ul>

            <h3 class="head3">
                <span class="version">v4.0.1</span> : <span class="date">2025-11-15</span>
            </h3>
            <p>Minor update:</p>
            <ul class="list-inside list-disc mb-4">
                <li>Fix issues with downloading categories and media</li>
            </ul>

            <h3 class="head3">
                <span class="version">v4.0.0</span> : <span class="date">2025-10-13</span>
            </h3>
            <p>Major rework of the application:</p>
            <ul class="list-inside list-disc mb-4">
                <li>Updates to support changes to the backend API</li>
                <li>Categories can now contain both photos and videos</li>
                <li>
                    All media re-encoded in avif and av1 for better quality and smaller file sizes
                </li>
                <li>Better support for loading appropriately sized media for screen resolution</li>
                <li>By special request: allow users to disable dimming images in grids/lists</li>
                <li>Add options to view or hide navigation and toolbar button names</li>
                <li>Migrated to Auth0 for authentication</li>
                <li>Increased security so only authorized users can access media files</li>
                <li>
                    Key dependency changes: migrated from unocss to tailwind, first use of Tanstack
                    Solid Query, and switched from pnpm to bun
                </li>
                <li>Replaced rating media with the ability to favorite media and categories</li>
                <li>Improved themes</li>
            </ul>

            <h3 class="head3">
                <span class="version">v3.0.2</span> : <span class="date">2023-10-11</span>
            </h3>
            <p>A handful of improvements:</p>
            <ul class="list-inside list-disc mb-4">
                <li>
                    Improve how the category filter is applied to the main category listing page
                </li>
                <li>
                    Update bulk edit tool to update categories once all media items have GPS data
                </li>
                <li>Draw histograms when media item was already loaded</li>
                <li>A number of minor styling improvements</li>
            </ul>

            <h3 class="head3">
                <span class="version">v3.0.1</span> : <span class="date">2023-08-26</span>
            </h3>
            <p>Fix an issue preventing some users from accessing photos.</p>

            <h3 class="head3 mt-3">
                <span class="version">v3.0.0</span> : <span class="date">2023-08-12</span>
            </h3>
            <p>
                Application re-write using{" "}
                <a href="https://www.solidjs.com/" class="text-primary">
                    SOLID <strong>JS</strong>
                </a>
                . The drivers for this effort include:
            </p>

            <ul class="list-inside list-disc mb-4">
                <li>Learning new/different technologies</li>
                <li>UX and DX performance improvements</li>
                <li>Switch to JSX templating</li>
                <li>
                    Adopt{" "}
                    <a href="https://unocss.dev/" class="text-primary">
                        UnoCSS
                    </a>{" "}
                    and{" "}
                    <a href="https://daisyui.com/" class="text-primary">
                        daisyUI
                    </a>{" "}
                    for styling
                </li>
                <li>Improved code sharing, in particular, adding functionality for videos</li>
            </ul>
        </>
    );
};

export default ViewApplication;
