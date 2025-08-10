/* eslint-env serviceworker */
import { precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { NetworkFirst, StaleWhileRevalidate, CacheFirst } from 'workbox-strategies';
import { setCatchHandler } from 'workbox-routing';



// eslint-disable-next-line no-restricted-globals
precacheAndRoute(self.__WB_MANIFEST);


// Cache navigation requests (HTML pages)
registerRoute(
  ({ request }) => request.mode === 'navigate',
  new NetworkFirst({
    cacheName: 'pages-cache',
  })
);

// Cache static assets (scripts, styles, etc.)
registerRoute(
  ({ request }) => ['style', 'script', 'worker'].includes(request.destination),
  new StaleWhileRevalidate({
    cacheName: 'static-resources',
  })
);


setCatchHandler(async ({ event }) => {
  if (event.request.destination === '') {
    return new Response(
      JSON.stringify({ error: 'Offline. No cached data.' }),
      {
        headers: { 'Content-Type': 'application/json' },
        status: 503,
      }
    );
  }
  return Response.error();
});