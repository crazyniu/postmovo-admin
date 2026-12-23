import { expect, test } from "bun:test";
import worker, { serverRequest } from "./worker.js";

test("serves pages and forwards API requests, both closed to frames and search engines", async () => {
  const asked = [];
  const answer = (name) => ({ fetch: (request) => { asked.push([name, new URL(request.url).pathname]); return new Response(name); } });
  const env = { APP_ORIGIN: "https://app.test", SERVER: answer("server"), ASSETS: answer("assets") };
  for (const path of ["/login", "/api/v1/auth/login", "/media/m1", "/assets/brand/postmovo-mark.png"]) {
    const response = await worker.fetch(new Request(`https://admin.test${path}`), env);
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
    expect(response.headers.get("X-Frame-Options")).toBe("DENY");
  }
  expect(asked).toEqual([
    ["assets", "/login"],
    ["server", "/api/v1/auth/login"],
    ["server", "/media/m1"],
    ["assets", "/assets/brand/postmovo-mark.png"],
  ]);
});

test("answers 404 for a build file of an older version, not the page", async () => {
  const page = { fetch: () => new Response("<!doctype html>", { headers: { "Content-Type": "text/html; charset=utf-8" } }) };
  const env = { APP_ORIGIN: "https://app.test", SERVER: page, ASSETS: page };
  const gone = await worker.fetch(new Request("https://admin.test/_app/immutable/nodes/0.old.js"), env);
  expect(gone.status).toBe(404);
  expect(gone.headers.get("Cache-Control")).toBe("no-store");
  expect((await worker.fetch(new Request("https://admin.test/users"), env)).status).toBe(200);
});

test("sends an unencrypted request to https before anything reads it", async () => {
  const unreachable = { fetch: () => { throw new Error("reached"); } };
  const response = await worker.fetch(new Request("http://admin.test/login?next=%2Fusers"), { SERVER: unreachable, ASSETS: unreachable });
  expect(response.status).toBe(301);
  expect(response.headers.get("Location")).toBe("https://admin.test/login?next=%2Fusers");
});

test("asks the server under the app's host, body and cookies included", async () => {
  const sent = serverRequest(
    new Request("https://admin.test/api/v1/auth/login?x=1", {
      method: "POST",
      body: "{}",
      headers: { Origin: "https://admin.test", Cookie: "a=b" },
    }),
    "https://app.test",
  );
  expect(sent.url).toBe("https://app.test/api/v1/auth/login?x=1");
  expect(sent.method).toBe("POST");
  expect(await sent.text()).toBe("{}");
  expect(sent.headers.get("Origin")).toBe("https://app.test");
  expect(sent.headers.get("Cookie")).toBe("a=b");
  expect(sent.headers.get("X-PostMovo-Console-Origin")).toBe("https://admin.test");
});

test.each(["https://evil.test", "null"])("keeps the foreign origin %s for the server to refuse", (origin) => {
  const sent = serverRequest(
    new Request("https://admin.test/api/v1/admin/users", { method: "POST", headers: { Origin: origin } }),
    "https://app.test",
  );
  expect(sent.headers.get("Origin")).toBe(origin);
});
