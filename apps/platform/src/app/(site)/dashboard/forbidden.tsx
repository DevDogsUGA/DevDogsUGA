import ConsoleForbidden from "~/classic/components/Content/ConsoleForbidden";

/**
 * A `forbidden()` thrown inside a dashboard page: the console's access-denied
 * card, in the site chrome. `requireAccess()` is the only thrower, and every
 * caller under (site) is a dashboard page.
 *
 * Keep this under /dashboard, not at the (site) root. vinext renders a
 * segment's forbidden fallback on every request to every page below it, and
 * `ConsoleForbidden` reads cookies and headers, so at the root it made every
 * public page dynamic: rendered per request with `no-store`, never cached.
 */
export default function DashboardForbidden() {
  return <ConsoleForbidden />;
}
