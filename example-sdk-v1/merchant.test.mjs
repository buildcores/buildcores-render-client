import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { json } from "node:stream/consumers";
import { test } from "node:test";
import { createRetailerServer, provisionRetailer } from "./merchant.mjs";

const config = {
  renderApiOrigin: "https://viewer.example",
  merchantOrigin: "https://shop.example",
  environment: "staging",
  label: "PC",
  source: { kind: "pc" },
  setupSample: { label: "Desk", shareCode: "published" }
};
const embed = {
  customerId: "merchant",
  environment: config.environment,
  embedId: "pc-demo",
  revision: 1,
  label: config.label,
  targetId: "pc-template",
  target: config.source,
  allowedOrigins: [config.merchantOrigin],
  enabled: true
};
const setupEmbed = {
  ...embed,
  embedId: "desk-demo",
  targetId: "desk-template",
  target: { kind: "setup", shareCode: config.setupSample.shareCode },
  label: config.setupSample.label
};

test("reuses the PC registration and provisions the configured Setup only", async () => {
  const result = await provisionRetailer({
    config,
    apiKey: "fixture",
    fetchApi: async (url, request) => {
      if (new URL(url).pathname === "/embed-config") return Response.json({});
      if (request.method === "GET") return Response.json([embed]);
      assert.equal(request.method, "POST");
      assert.deepEqual(JSON.parse(request.body), {
        label: setupEmbed.label,
        allowedOrigins: [config.merchantOrigin],
        target: setupEmbed.target
      });
      return Response.json(setupEmbed);
    }
  });
  assert.deepEqual(result, { embed, setupEmbed });
});

test("a disabled Setup stays disabled and the PC sample still starts", async () => {
  const requests = [];
  const result = await provisionRetailer({
    config,
    apiKey: "fixture",
    fetchApi: async (url, request) => {
      const path = new URL(url).pathname;
      requests.push([request.method, path]);
      if (path === "/embed-config") return Response.json({});
      return Response.json([embed, { ...setupEmbed, enabled: false }]);
    }
  });
  assert.deepEqual(result, { embed });
  assert.deepEqual(requests, [
    ["PATCH", "/embed-config"],
    ["GET", "/embeds"]
  ]);
});

async function listen(t, server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  return "http://127.0.0.1:" + server.address().port;
}

test("the compatibility route validates includeAdvanced before lookup and forwards each boolean unchanged", async (t) => {
  const partId = "111111111111111111111111";
  const installed = [{ partId, count: 1 }];
  const requests = [];
  const upstream = createServer(async (request, response) => {
    const path = new URL(request.url, config.renderApiOrigin).pathname;
    if (request.method === "GET") {
      requests.push(path);
      const data = [{ community_id: partId, part_category: "CPU", buildcores_id: "cpu" }];
      response.end(JSON.stringify({ result: { data } }));
      return;
    }
    requests.push([request.method, path, await json(request)]);
    response.end(JSON.stringify({ status: "evaluated" }));
  });
  const origin = await listen(t, upstream);
  const merchant = createRetailerServer({
    config: { ...config, catalogApiOrigin: origin, renderApiOrigin: origin },
    embed,
    apiKey: "fixture",
    keyId: "test"
  });
  const shop = await listen(t, merchant);
  function check(body) {
    return fetch(shop + "/api/compatibility", {
      method: "POST",
      headers: { origin: config.merchantOrigin, "content-type": "application/json" },
      body: JSON.stringify({ installed, ...body })
    });
  }

  for (const includeAdvanced of ["true", "false", 0, 1, null, [], {}]) {
    const response = await check({ includeAdvanced });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /includeAdvanced/);
  }
  assert.deepEqual(requests, []);

  for (const flag of [{}, { includeAdvanced: false }, { includeAdvanced: true }]) {
    const response = await check(flag);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "evaluated", inputPartIds: [partId] });
    const parts = [{ category: "CPU", buildcoresId: "cpu" }];
    assert.deepEqual(requests.splice(0), [
      "/trpc/parts.getPartsByDbIds",
      ["POST", "/part-details/compatibility", { environment: "staging", parts, ...flag }]
    ]);
  }
});

async function start(t, registration) {
  const server = createRetailerServer({ config, embed, setupEmbed: registration, apiKey: "fixture", keyId: "test" });
  const origin = await listen(t, server);
  let cookie;
  return async (path, body, useCookie = true) => {
    const headers = { origin: config.merchantOrigin, "content-type": "application/json" };
    if (cookie && useCookie) headers.cookie = cookie;
    const response = await fetch(origin + "/api/editor/" + path, {
      method: "POST",
      headers,
      body: JSON.stringify(body)
    });
    cookie = response.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    return response;
  };
}

// Inspect claims issued by our loopback fixture with a synthetic key.
function claims(grant) {
  return JSON.parse(Buffer.from(grant.split(".")[1], "base64url"));
}

test("PC and Setup grants remain bound to their visitor, source, and access mode across renewals", async (t) => {
  const post = await start(t, setupEmbed);
  const pc = await (await post("open", {})).json();
  const setup = await (await post("open", { sample: "setup" })).json();
  const initial = claims(new URLSearchParams(new URL(setup.iframeUrl).hash.slice(1)).get("token"));
  assert.equal(initial.embedId, setupEmbed.embedId);
  assert.equal(initial.access, "edit");
  assert.ok(initial.externalBuildId);
  const renewed = await (await post("renew", { editorSession: setup.editorSession, sample: "pc" })).json();
  const refreshed = claims(renewed.token);
  assert.equal(refreshed.targetId, setupEmbed.targetId);
  assert.equal(refreshed.jti, initial.jti);
  assert.equal(refreshed.externalBuildId, initial.externalBuildId);
  const original = claims(
    (await (await post("renew", { editorSession: pc.editorSession, sample: "setup" })).json()).token
  );
  assert.equal(original.embedId, embed.embedId);
  assert.equal(original.access, "configure");
  assert.equal(original.externalBuildId, undefined);
  const reopen = await (await post("open", { sample: "setup" })).json();
  const saved = claims(new URLSearchParams(new URL(reopen.iframeUrl).hash.slice(1)).get("token"));
  assert.notEqual(saved.jti, initial.jti);
  assert.equal(saved.externalBuildId, initial.externalBuildId);
  assert.equal((await post("open", { sample: "unknown" })).status, 400);
  const otherVisitor = await post("renew", { editorSession: setup.editorSession }, false);
  assert.equal(otherVisitor.status, 401);
});

test("a PC-only server rejects unconfigured Setup requests", async (t) => {
  const post = await start(t);
  assert.equal((await post("open", { sample: "setup" })).status, 400);
  assert.equal((await post("open", {})).status, 200);
});
