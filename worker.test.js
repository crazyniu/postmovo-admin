import { expect, test } from "bun:test";
import worker, { serverRequest, validAccessToken } from "./worker.js";

const team = "team.cloudflareaccess.com";
const audience = "aud-1";
const algorithm = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
const pair = (await crypto.subtle.generateKey(
  { ...algorithm, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
  true,
  ["sign", "verify"],
));
const other = await crypto.subtle.generateKey(
  { ...algorithm, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
  true,
  ["sign", "verify"],
);
const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };
const certs = async () => Response.json({ keys: [jwk] });
const encode = (value) => Buffer.from(value).toString("base64url");

async function token(claims = {}, { key = pair.privateKey, header = {} } = {}) {
  const head = encode(JSON.stringify({ alg: "RS256", kid: "k1", ...header }));
  const body = encode(
    JSON.stringify({ iss: `https://${team}`, aud: [audience], exp: Date.now() / 1000 + 60, ...claims }),
  );
  const signature = await crypto.subtle.sign(algorithm, key, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${encode(signature)}`;
}
const check = (value) => validAccessToken(value, { team, audience }, certs);

test("accepts a token Access signed for this application", async () => {
  expect(await check(await token())).toBe(true);
});

test.each([
  ["no token", async () => null],
  ["another application", () => token({ aud: ["aud-2"] })],
  ["another team", () => token({ iss: "https://evil.cloudflareaccess.com" })],
  ["an expired token", () => token({ exp: Date.now() / 1000 - 1 })],
  ["a foreign signature", () => token({}, { key: other.privateKey })],
  ["an unknown key", () => token({}, { header: { kid: "k2" } })],
  ["an unsigned token", () => token({}, { header: { alg: "none" } })],
])("refuses %s", async (_name, make) => {
  expect(await check(await make())).toBe(false);
});

test("refuses a request without a token before it reaches the server", async () => {
  const unreachable = { fetch: () => { throw new Error("reached"); } };
  const env = { ACCESS_TEAM_DOMAIN: team, ACCESS_AUDIENCE: audience, SERVER: unreachable, ASSETS: unreachable };
  const response = await worker.fetch(new Request("https://admin.test/api/v1/admin/users"), env);
  expect(response.status).toBe(403);
});

test("asks the server under the app's host, body and cookies included", async () => {
  const sent = serverRequest(
    new Request("https://admin.test/api/v1/auth/login?x=1", {
      method: "POST",
      body: "{}",
      headers: { Origin: "https://admin.test", Cookie: "a=b", "Cf-Access-Jwt-Assertion": "t" },
    }),
    "https://app.test",
  );
  expect(sent.url).toBe("https://app.test/api/v1/auth/login?x=1");
  expect(sent.method).toBe("POST");
  expect(await sent.text()).toBe("{}");
  expect(sent.headers.get("Origin")).toBe("https://app.test");
  expect(sent.headers.get("Cookie")).toBe("a=b");
  expect(sent.headers.get("Cf-Access-Jwt-Assertion")).toBeNull();
  expect(sent.headers.get("X-PostMovo-Console-Origin")).toBe("https://admin.test");
});

test.each(["https://evil.test", "null"])("keeps the foreign origin %s for the server to refuse", (origin) => {
  const sent = serverRequest(
    new Request("https://admin.test/api/v1/admin/users", { method: "POST", headers: { Origin: origin } }),
    "https://app.test",
  );
  expect(sent.headers.get("Origin")).toBe(origin);
});
