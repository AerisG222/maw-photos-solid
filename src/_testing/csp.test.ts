import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

/*
   The content security policy allows the inline script in index.html by the hash
   of its text, so any change to that script - a comment, its indentation - has
   to be made in the server's configuration too. Missed, the browser refuses the
   script and only production shows it: as a flash of the wrong theme.
*/
const inlineScripts = () =>
    [...readFileSync("index.html", "utf8").matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
        match => match[1]!
    );

test.each(["prod", "staging"])("the %s policy allows exactly the inline scripts we have", name => {
    const config = readFileSync(`etc/nginx/conf.d/${name}.maw-photos.conf`, "utf8");
    const policy = /set \$CSP_SCRIPT "([^"]*)"/.exec(config)![1]!;
    const allowed = [...policy.matchAll(/'(sha256-[^']+)'/g)].map(match => match[1]);
    const needed = inlineScripts().map(
        script => `sha256-${createHash("sha256").update(script).digest("base64")}`
    );

    expect(needed).toHaveLength(1);
    expect(allowed).toEqual(needed);
    // a browser ignores this beside a hash, but one without the other would let anything run
    expect(policy).not.toContain("'unsafe-inline'");
});
