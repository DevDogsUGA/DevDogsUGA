import { readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { describe, expect, it, vi } from "vitest";
vi.mock("~/env", () => ({ env: { DEPLOY_ENV: "development" } }));
vi.mock("~/supabase/proxy", () => ({
  updateSession: vi.fn(() => Promise.resolve(new Response(null))),
}));
import { NextRequest } from "next/server";
import { middleware } from "~/middleware";
import {
  DASHBOARD_API_ROUTES,
  isDashboardApiRoute,
} from "./dashboardApiRoutes";

const API_ROOT = resolve("src/app/(api)");

function routeHandlers(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return routeHandlers(path);
    if (!/^route\.tsx?$/.test(entry.name)) return [];
    return [`/${relative(API_ROOT, dir).split(sep).join("/")}`];
  });
}

function request(path: string, cookie?: string, method = "GET") {
  return new NextRequest(`https://devdogs.uga.edu${path}`, {
    method,
    headers: cookie ? { cookie } : {},
  });
}

describe("dashboard API routes", () => {
  it("lists every route handler under (api)/dashboard", () => {
    expect([...DASHBOARD_API_ROUTES].sort()).toEqual(
      routeHandlers(join(API_ROOT, "dashboard")).sort(),
    );
  });

  it("matches the handlers but not the pages beside them", () => {
    for (const path of [
      "/dashboard/data/exports/prepare",
      "/dashboard/data/imports/validate",
      "/dashboard/docs-preview-assets/intro/abc123/img/a.png",
      "/dashboard/graphics/brand",
      "/dashboard/graphics/meetings/m-1/image",
      "/dashboard/graphics/meetings/m-1/zip/",
    ]) {
      expect(isDashboardApiRoute(path)).toBe(true);
    }
    for (const path of [
      "/dashboard",
      "/dashboard/data",
      "/dashboard/data/exports",
      "/dashboard/data/imports",
      "/dashboard/docs-preview/intro",
      "/dashboard/graphics/meetings/m-1",
    ]) {
      expect(isDashboardApiRoute(path)).toBe(false);
    }
  });
});

describe("signed-out dashboard requests", () => {
  it("send a page request to sign-in with a 307", async () => {
    const response = await middleware(request("/dashboard/profile?tab=a b"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://devdogs.uga.edu/auth?callbackPath=%2Fdashboard%2Fprofile%3Ftab%3Da%2520b",
    );
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("leave a server action's POST to the action", async () => {
    const response = await middleware(
      request("/dashboard/profile", undefined, "POST"),
    );
    expect(response.headers.get("location")).toBeNull();
  });

  it("treat a lone PKCE verifier cookie as signed out", async () => {
    const response = await middleware(
      request("/dashboard", "sb-ref-auth-token-code-verifier=x"),
    );
    expect(response.headers.get("location")).toBe(
      "https://devdogs.uga.edu/auth?callbackPath=%2Fdashboard",
    );
  });

  it("leave a request with a session cookie to the layout", async () => {
    const response = await middleware(
      request("/dashboard", "sb-ref-auth-token=x"),
    );
    expect(response.headers.get("location")).toBeNull();
  });

  it("leave route handlers to answer for themselves", async () => {
    const response = await middleware(
      request("/dashboard/data/exports/prepare"),
    );
    expect(response.headers.get("location")).toBeNull();
  });
});
