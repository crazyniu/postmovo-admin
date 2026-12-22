// Serves the built console and hands API and media requests to the PostMovo app
// Worker unchanged, host included, so the server's same-origin session check
// sees one origin: the admin host.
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

export default {
  async fetch(request, env) {
    const access = { team: env.ACCESS_TEAM_DOMAIN, audience: env.ACCESS_AUDIENCE };
    if (!(await validAccessToken(request.headers.get("Cf-Access-Jwt-Assertion"), access)))
      return new Response("Forbidden", { status: 403 });
    const { pathname } = new URL(request.url);
    const source = FORWARDED.test(pathname) ? env.SERVER : env.ASSETS;
    const answer = await source.fetch(request);
    const response = new Response(answer.body, answer);
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("Referrer-Policy", "same-origin");
    return response;
  },
};
