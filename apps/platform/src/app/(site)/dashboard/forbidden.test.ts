import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("site forbidden page", () => {
  // vinext renders a segment's forbidden fallback on every request below it.
  // The console card reads the session, so at the (site) root it would make
  // every public page dynamic and uncacheable.
  it("lives under /dashboard, not at the site root", () => {
    expect(existsSync(resolve("src/app/(site)/forbidden.tsx"))).toBe(false);
    expect(existsSync(resolve("src/app/(site)/dashboard/forbidden.tsx"))).toBe(
      true,
    );
  });
});
