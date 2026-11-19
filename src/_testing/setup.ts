/*
   Matchers that say what they mean.

   `expect(el.getAttribute("title")).toBe("...")` fails with two strings and no
   indication of which element disappointed it. `toHaveAttribute` names the
   element, the attribute and both values. Across two hundred tests that is the
   difference between a failure you can read and one you have to reproduce.
*/
import "@testing-library/jest-dom/vitest";

import { configure } from "@solidjs/testing-library";
import { flush } from "solid-js";

/*
   An event a test fires has landed by the time the test looks.

   Solid 2 applies writes together at the end of the frame, so a click that
   opens a sheet has not opened it on the next line - and every test written
   as "click, then look" would need a `flush()` between the two. In the page
   the frame ends long before anybody looks; this makes a test the same.
*/
configure({
    eventWrapper: fire => {
        const result: unknown = fire();
        flush();

        return result;
    }
});
