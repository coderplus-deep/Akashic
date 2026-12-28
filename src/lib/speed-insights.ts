import { injectSpeedInsights } from '@vercel/speed-insights';

/** Pages that hold account details or one-time codes. Nothing is reported from them. */
const PRIVATE = /^\/(sign-in|register|reset-password|account|auth|meet-rory)(\/|$)/;

/**
 * Starts Vercel Speed Insights, once per visit. Used instead of the package's Astro component,
 * which starts again on every page change made by ClientRouter.
 *
 * Each report carries the page's address, and addresses here can hold search words and codes
 * from account emails, so only the plain path is sent. Section 3 of the Privacy Policy promises
 * this: change both together.
 */
export function startSpeedInsights() {
  injectSpeedInsights(
    {
      framework: 'astro',
      beforeSend(event) {
        const url = new URL(event.url, location.origin);
        return PRIVATE.test(url.pathname) ? null : { ...event, url: url.origin + url.pathname };
      },
    },
    import.meta.env.PUBLIC_VERCEL_OBSERVABILITY_CLIENT_CONFIG,
  );
}
