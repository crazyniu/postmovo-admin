// Serves the built console and hands API and media requests to the PostMovo app
// Worker under the app's own host: the server takes every other host for a
// customer's short link domain.
//
// Anyone can open the host: the server decides who gets in. It accepts only the
// instance admin with a passkey or a second step, and app.postmovo.com blocks the
// admin API, so this console is the one way to it.

const FORWARDED = /^\/(api\/|media\/[^/]+|avatars\/[^/]+)/;

/**
 * The request as the app's own page would send it. Only an Origin that is this console becomes the
 * app's; any other one stays, so the server's same-origin session check still refuses it. The
 * console names itself in a header, because browsers tie its passkeys to its own host.
 */
export function serverRequest(request, appOrigin) {
  const url = new URL(request.url);
  const headers = new Headers(request.headers);
  if (headers.get("Origin") === url.origin) headers.set("Origin", appOrigin);
  headers.delete("Referer");
  headers.set("X-PostMovo-Console-Origin", url.origin);
  const target = new URL(url.pathname + url.search, appOrigin);
  return new Request(target, new Request(request, { headers, redirect: "manual" }));
}

/**
 * A file of the build that is gone belongs to an older version of the page. Any other unknown
 * address answers with the page itself, which a browser would refuse to run as a script.
 */
async function asset(request, pathname, env) {
  const answer = await env.ASSETS.fetch(request);
  const isPage = answer.headers.get("Content-Type")?.startsWith("text/html");
  if (!pathname.startsWith("/_app/") || !isPage) return answer;
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol === "http:") {
      url.protocol = "https:";
      return Response.redirect(url.href, 301);
    }
    const { pathname } = url;
    const answer = FORWARDED.test(pathname)
      ? await env.SERVER.fetch(serverRequest(request, env.APP_ORIGIN))
      : await asset(request, pathname, env);
    const response = new Response(answer.body, answer);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
    response.headers.set("Referrer-Policy", "same-origin");
    return response;
  },
};
