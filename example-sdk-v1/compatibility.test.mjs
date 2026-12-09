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
