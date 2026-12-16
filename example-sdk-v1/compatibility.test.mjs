import test from "node:test";
import assert from "node:assert/strict";
import { checkInstalledParts } from "./compatibility.mjs";

const cpu = "111111111111111111111111";
const ram = "222222222222222222222222";
const installed = [
  { partId: ram, count: 4 },
  { partId: cpu, count: 1 }
];
function check(rows, fetchApi) {
  return checkInstalledParts({
    installed: rows,
    catalogOrigin: "https://catalog.example",
    renderOrigin: "https://render.example",
    environment: "staging",
    apiKey: "example",
    fetchApi
  });
}

test("converts four installed sticks into two kits and checks the installed CPU even when catalog order differs", async () => {
  const verdict = { status: "evaluated", summary: { overallStatus: "COMPATIBLE" } };
  let calls = 0;
  const result = await check(installed, async (url, options) => {
    calls++;
    if (url.origin === "https://catalog.example") {
      assert.equal(options.headers, undefined);
      assert.deepEqual(JSON.parse(url.searchParams.get("input")), { ids: [ram, cpu] });
      return Response.json({
        result: {
          data: [
            { community_id: cpu, part_category: "CPU", buildcores_id: "installed-cpu" },
            {
              community_id: ram,
              part_category: "RAM",
              buildcores_id: "kit",
              v2Fields: { modules: { quantity: 2 } }
            }
          ]
        }
      });
    }
    assert.equal(url.href, "https://render.example/part-details/compatibility");
    assert.deepEqual(JSON.parse(options.body), {
      environment: "staging",
      parts: [
        { category: "RAM", buildcoresId: "kit" },
        { category: "RAM", buildcoresId: "kit" },
        { category: "CPU", buildcoresId: "installed-cpu" }
      ]
    });
    return Response.json(verdict);
  });
  assert.equal(calls, 2);
  assert.deepEqual(result, { status: 200, body: { ...verdict, inputPartIds: [ram, ram, cpu] } });
});

test("an unresolved installed item suppresses the verdict on the entire build", async () => {
  const result = await check(installed, async (url) => {
    assert.equal(url.origin, "https://catalog.example");
    return Response.json({ result: { data: [] } });
  });
  assert.equal(result.status, 422);
});

test("omits monitors and accessories while preserving the input index of each checked purchase", async () => {
  const monitor = "333333333333333333333333";
  const accessory = "444444444444444444444444";
  const rows = [monitor, cpu, accessory].map((partId) => ({ partId, count: 1 }));
  const result = await check(rows, async (url, options) => {
    if (url.origin === "https://catalog.example") {
      return Response.json({
        result: {
          data: [
            { community_id: monitor, part_category: "Monitor", buildcores_id: "display" },
            { community_id: accessory, part_category: "Accessory", buildcores_id: "cable" },
            { community_id: cpu, part_category: "CPU", buildcores_id: "processor" }
          ]
        }
      });
    }
    assert.deepEqual(JSON.parse(options.body).parts, [{ category: "CPU", buildcoresId: "processor" }]);
    return Response.json({ status: "evaluated" });
  });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.inputPartIds, [cpu]);
});

test("a non-3D OS and a keyboard do not invalidate a dual GPU check", async () => {
  const gpu = "555555555555555555555555";
  const os = "666666666666666666666666";
  const keyboard = "777777777777777777777777";
  const rows = [
    { partId: os, count: 1 },
    { partId: gpu, count: 2 },
    { partId: keyboard, count: 1 }
  ];
  const result = await check(rows, async (url, options) => {
    if (url.origin === "https://catalog.example") {
      return Response.json({
        result: {
          data: [
            { community_id: os, part_category: "OS", buildcores_id: "software" },
            { community_id: gpu, part_category: "GPU", buildcores_id: "graphics" },
            { community_id: keyboard, part_category: "Keyboard", buildcores_id: "keyboard" }
          ]
        }
      });
    }
    assert.deepEqual(JSON.parse(options.body).parts, [
      { category: "GPU", buildcoresId: "graphics" },
      { category: "GPU", buildcoresId: "graphics" }
    ]);
    return Response.json({ status: "evaluated" });
  });
  assert.equal(result.status, 200);
  assert.deepEqual(result.body.inputPartIds, [gpu, gpu]);
});

test("a selection containing only excluded items never requests a compatibility verdict", async () => {
  const result = await check(installed, async (url) => {
    assert.equal(url.origin, "https://catalog.example");
    return Response.json({
      result: {
        data: [
          { community_id: cpu, part_category: "Monitor", buildcores_id: "monitor" },
          { community_id: ram, part_category: "Accessory", buildcores_id: "cable" }
        ]
      }
    });
  });
  assert.equal(result.status, 422);
  assert.equal(result.body.summary, undefined);
});
