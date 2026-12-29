---
title: PC Compatibility Engine (Beta)
description: Find parts that fit the active PC and explain conflicts in a proposed build.
---

# PC Compatibility Engine (Beta)

Use the part browser to help shoppers choose a component. Whole-build checks run the same 12 Core rules as the BuildCores app by default. Your backend can [opt in to all 34 rules](#core-and-advanced-checks).

## Find parts for the active PC

The built-in PC picker uses the current selection when listing candidates. If you build your own picker, call `editor.searchParts()` after the [editor is ready](./quickstart.md). The service filters candidates before returning a page. For example, a PC with an AM5 motherboard excludes CPUs known to require AM4.

```js
const { parts: cpuChoices } = await editor.searchParts({
  category: "CPU",
  query: "Ryzen"
});

// Each choice has a name for display and an id for parts.add or parts.replace.
console.table(cpuChoices.map(({ name, id }) => ({ name, id })));
```

A search result is a candidate for this edit. To see findings and missing categories for the assembled PC, [check the whole build](#check-a-proposed-build).

### Replace an installed RAM kit

For categories that accept multiple purchases, such as RAM, the existing kits count toward fit. Pass the `instanceId` of the kit the shopper is replacing so that occurrence is excluded from the search. Omit `replaceInstanceId` when the shopper is adding another kit.

```js
const state = await editor.getState();
const activePc = state.builds.find((pc) => pc.id === state.view.buildId) ?? state.builds[0];
const kit = activePc?.parts.find((part) => part.category === "RAM");
if (!kit) throw new Error("Select an installed RAM kit to replace.");

// This example uses the first RAM kit. In your UI, use the row the shopper selected.
const { parts: ramChoices } = await editor.searchParts({
  category: "RAM",
  query: "DDR5",
  replaceInstanceId: kit.instanceId
});

// Call this with the shopper's choice from ramChoices.
function replaceKit(choice) {
  return editor.parts.replace({ instanceId: kit.instanceId, partId: choice.id });
}
```

## Check a proposed build

From your backend, send `POST /part-details/compatibility` with a Render API key or a delegated token with `data:read` access. Use the [public BuildCores IDs from catalog mapping](./catalog.md). The check also works for a parts list that has never been loaded into a viewer.

Leave monitors and accessories out of the compatibility request. Keep them in the viewer and cart. Show items in `build.unmatchedParts` separately as unchecked. They have no BuildCores ID.

Send 1–64 entries in the same order as your parts list. Include one entry for each kit or pack purchased. For example, buying two identical RAM kits means sending the same entry twice. Supported categories are `CPU`, `Motherboard`, `RAM`, `GPU`, `CPUCooler`, `PCCase`, `PSU`, `Storage`, and `CaseFan`.

### Core and Advanced checks

`includeAdvanced` is an optional JSON boolean alongside `environment` and `parts`. It applies only to the current request. The built-in picker and `editor.searchParts()` keep the same filters.

| `includeAdvanced`  | Rules evaluated                                                     |
| ------------------ | ------------------------------------------------------------------- |
| Omitted or `false` | Only the 12 Core rules. The response contains no Advanced findings. |
| `true`             | All 34 rules (12 Core and 22 Advanced).                             |

**Nine Core rules can report conflicts.**

- The CPU socket must match the motherboard, and the motherboard must fit the case.
- The motherboard must support the RAM generation and module form factor.
- The GPU, CPU cooler and PSU must fit the case. The case must also support the PSU mounting form factor.
- The PSU must cover the estimated power draw.

**The other three Core rules are RAM advisories.** They check available slots and the CPU and motherboard memory limits. For example, choosing four modules for a two-slot board triggers a warning. That warning alone never makes the build incompatible.

**The 22 Advanced rules** cover additional details such as BIOS support, cooler mounting, CPU memory support, PCIe lanes, power connectors and shared storage ports. They can change the verdict. For example, if a shopper selects only a DDR5-only CPU and DDR4 RAM, Core checks wait for a motherboard to check RAM generation. With Advanced checks enabled, the CPU and RAM already conflict.

### Send a request

This example checks the CPU and motherboard from the [sample](./sample.md) with Core checks only.

```js
// Node.js on your backend. Use a staging key with the staging environment.
async function checkBuild(parts, includeAdvanced = false) {
  const response = await fetch("https://www.renderapi.buildcores.com/part-details/compatibility", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.BUILDCORES_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ environment: "staging", parts, includeAdvanced })
  });
  if (!response.ok) throw new Error(`Build check failed (HTTP ${response.status})`);
  return response.json();
}

const parts = [
  { category: "CPU", buildcoresId: "uu9k42l5w" },
  { category: "Motherboard", buildcoresId: "e2ypscb7u" }
];
const result = await checkBuild(parts);
```

**If your integration relies on all 34 rules, send `"includeAdvanced": true` on every request.** Calling `await checkBuild(parts, true)` sends this JSON body.

```json
{
  "environment": "staging",
  "parts": [
    { "category": "CPU", "buildcoresId": "uu9k42l5w" },
    { "category": "Motherboard", "buildcoresId": "e2ypscb7u" }
  ],
  "includeAdvanced": true
}
```

### Present findings

For an `evaluated` response, use each finding's `severity` to explain it to the shopper.

| `severity`   | How to present the finding                                                     |
| ------------ | ------------------------------------------------------------------------------ |
| `error`      | Show every conflict first, with its `message` and the affected products.       |
| `disclaimer` | Show a warning. An advisory check failed or a check could not confirm a match. |
| `note`       | Show an informational note.                                                    |

In both modes, each item in `summary.findings[]` includes two display fields.

- `tier` identifies the rule as `"core"` or `"advanced"`.
- `visibleByDefault` is a display hint. It is `true` for every Core finding, every error and every failed check, including failed advisories. It is `false` for other Advanced warnings and notes.

The [sample](./sample.md#read-the-compatibility-results) shows all findings from both tiers when **Include advanced checks** is on, even when `visibleByDefault` is `false`.

### Explain a socket conflict

Pairing an AM4 CPU with an AM5 motherboard returns `status: "evaluated"` with `summary.overallStatus` set to `INCOMPATIBLE` in either scope. The socket finding has `tier: "core"`, `severity: "error"` and `visibleByDefault: true`.

> The selected CPU and motherboard use different sockets.

Use `affectedInstanceIds` and `instances[].inputIndex` to highlight the original selections. Indexes start at zero. A kit can produce several instances with the same input index and different `unitIndex` values.

```js
if (result.status === "evaluated") {
  const inputIndexByInstance = new Map(result.instances.map(({ instanceId, inputIndex }) => [instanceId, inputIndex]));
  for (const finding of result.summary.findings) {
    const rows = new Set(finding.affectedInstanceIds.map((id) => inputIndexByInstance.get(id)));
    console.log(finding.tier, finding.visibleByDefault, finding.severity, finding.message, [...rows]);
  }
}
```

### Read the verdict and coverage together

Only the rules selected for this request contribute to `summary.overallStatus`, `summary.findings`, `summary.coverageStatus` and `summary.missingCategories`. A PC that passes Core checks can still have Advanced findings when you opt in.

`INCOMPATIBLE` means a conflict was found. For `COMPATIBLE_WITH_DISCLAIMERS`, show **Needs review**. `COMPATIBLE` means the evaluated checks passed.

When `summary.coverageStatus` is `awaitingSelection`, use `summary.missingCategories` to show which parts are still needed alongside any conflicts. A status of `complete` means no selected rule is waiting for more parts. Individual checks may still have warnings about missing specifications.

### Handle an unresolved part

If a public ID is missing or ambiguous in its category, the endpoint returns HTTP 200 with `status: "unresolved"`. Each entry points to an original input index. Resolve those catalog mappings and repeat the check before showing a verdict.

```json
{
  "status": "unresolved",
  "unresolved": [
    {
      "inputIndex": 1,
      "category": "Motherboard",
      "buildcoresId": "YOUR_MOTHERBOARD_BUILDCORES_ID",
      "status": "not_found"
    }
  ]
}
```

The other unresolved reason is `ambiguous`. HTTP failures follow the separate error path in `checkBuild()`.
