// Serves the built console and hands API and media requests to the PostMovo app
// Worker under the app's own host: the server takes every other host for a
// customer's short link domain.
//
// Cloudflare Access guards the host. The Worker checks the Access token again,
// so a missing or changed Access application closes the console instead of
// opening it.

const FORWARDED = /^\/(api\/|media\/[^/]+|avatars\/[^/]+)/;
const KEYS_LIFETIME = 60 * 60 * 1000;
let cachedKeys = { until: 0, keys: [] };

const bytes = (part) =>
  Uint8Array.from(atob(part.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
const json = (part) => JSON.parse(new TextDecoder().decode(bytes(part)));

async function signingKeys(team, fetcher) {
  if (cachedKeys.until > Date.now()) return cachedKeys.keys;
  const response = await fetcher(`https://${team}/cdn-cgi/access/certs`);
  if (!response.ok) throw new Error(`Access certificates returned ${response.status}`);
  const { keys } = await response.json();
  cachedKeys = { until: Date.now() + KEYS_LIFETIME, keys };
  return keys;
}

/** Whether the token was signed by this team's Access for this application and is still valid. */
export async function validAccessToken(token, { team, audience }, fetcher = fetch, now = Date.now()) {
  try {
    const [head, body, signature] = (token ?? "").split(".");
    if (!head || !body || !signature || !team || !audience) return false;
    const { kid, alg } = json(head);
    const claims = json(body);
    if (alg !== "RS256" || claims.iss !== `https://${team}`) return false;
    if (![claims.aud].flat().includes(audience) || !(claims.exp * 1000 > now)) return false;
    const jwk = (await signingKeys(team, fetcher)).find((key) => key.kid === kid);
    if (!jwk) return false;
    const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
    const key = await crypto.subtle.importKey("jwk", jwk, algorithm, false, ["verify"]);
    const signed = new TextEncoder().encode(`${head}.${body}`);
    return await crypto.subtle.verify(algorithm, key, bytes(signature), signed);
  } catch (error) {
    console.error("Access token check failed", error);
    return false;
  }
}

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
  headers.delete("Cf-Access-Jwt-Assertion");
  headers.set("X-PostMovo-Console-Origin", url.origin);
  const target = new URL(url.pathname + url.search, appOrigin);
  return new Request(target, new Request(request, { headers, redirect: "manual" }));
}

export default {
  async fetch(request, env) {
    const access = { team: env.ACCESS_TEAM_DOMAIN, audience: env.ACCESS_AUDIENCE };
    if (!(await validAccessToken(request.headers.get("Cf-Access-Jwt-Assertion"), access)))
      return new Response("Forbidden", { status: 403 });
    const { pathname } = new URL(request.url);
    const answer = FORWARDED.test(pathname)
      ? await env.SERVER.fetch(serverRequest(request, env.APP_ORIGIN))
      : await env.ASSETS.fetch(request);
    const response = new Response(answer.body, answer);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("Referrer-Policy", "same-origin");
    return response;
  },
};
