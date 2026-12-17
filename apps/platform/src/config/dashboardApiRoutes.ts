/**
 * The route handlers under `src/app/(api)/dashboard`, in folder form. They
 * check the caller themselves and answer in their own shape, so middleware
 * never sends a signed-out request for one to sign-in.
 * `dashboardApiRoutes.test.ts` keeps this list equal to the folder.
 */
export const DASHBOARD_API_ROUTES = [
  "/dashboard/data/exports/prepare",
  "/dashboard/data/imports/[step]",
  "/dashboard/docs-preview-assets/[slug]/[sha]/[...path]",
  "/dashboard/graphics/brand",
  "/dashboard/graphics/meetings/[meetingId]/image",
  "/dashboard/graphics/meetings/[meetingId]/zip",
] as const;

function routePattern(route: string): RegExp {
  const source = route
    .split("/")
    .map((segment) =>
      segment.startsWith("[...")
        ? ".+"
        : segment.startsWith("[")
          ? "[^/]+"
          : segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    )
    .join("/");
  return new RegExp(`^${source}/?$`);
}

const PATTERNS = DASHBOARD_API_ROUTES.map(routePattern);

/** Whether a request pathname reaches one of `DASHBOARD_API_ROUTES`. */
export function isDashboardApiRoute(pathname: string): boolean {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    /* Invalid escapes do not match a handler. */
  }
  return PATTERNS.some((pattern) => pattern.test(decoded));
}
