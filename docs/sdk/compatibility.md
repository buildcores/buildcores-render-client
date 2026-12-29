---
title: PC Compatibility Engine (Beta)
description: Find parts that fit the active PC and explain conflicts in a proposed build.
---

# PC Compatibility Engine (Beta)

Use the part browser when a shopper is choosing a component. Use a whole-build check when your backend already has a parts list and needs to explain a conflict.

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

```js
// Node.js on your backend. Use a staging key with the staging environment.
async function checkBuild(parts) {
  const response = await fetch("https://www.renderapi.buildcores.com/part-details/compatibility", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.BUILDCORES_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ environment: "staging", parts })
  });
  if (!response.ok) throw new Error(`Build check failed (HTTP ${response.status})`);
  return response.json();
}

const parts = [
  { category: "CPU", buildcoresId: "YOUR_CPU_BUILDCORES_ID" },
  { category: "Motherboard", buildcoresId: "YOUR_MOTHERBOARD_BUILDCORES_ID" }
];
const result = await checkBuild(parts);
```

### Core and Advanced checks

One request runs all applicable checks. The request and existing response fields are unchanged. Each item in `summary.findings[]` in an `evaluated` response has two additional fields.

- `tier` identifies the check as `"core"` or `"advanced"`.
- `visibleByDefault` is `true` for every Core finding, every error and every failed check, including failed advisory checks. It is `false` for other Advanced warnings and notes.

**Core** covers the following checks.

- **CPU and motherboard** — CPU socket match and motherboard fit in the case.
- **Memory** — the motherboard's supported RAM generation, module form factor, available slot count, and total capacity against both CPU and motherboard limits.
- **Dimensions and mounting** — GPU, CPU cooler and PSU dimensions, plus the PSU mounting form factor.
- **Power** — estimated build power against the PSU's capacity.

All other checks are **Advanced**. A finding's `severity` determines how to explain it to the shopper.

| `severity`   | How to present the finding                                                                                                       |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `error`      | Show the conflict, its `message` and the affected products above both disclosures, regardless of tier.                           |
| `disclaimer` | Show a warning. A failed advisory check still has warning severity. An unknown result means the check could not confirm a match. |
| `note`       | Show the information as a note even when the API marks it visible by default.                                                    |

The [sample](./sample.md) collapses a finding only when all three conditions below hold. Older responses with missing fields and findings with unfamiliar tiers stay visible.

```js
function isAdditionalFinding({ tier, visibleByDefault, severity }) {
  if (tier !== "advanced" || visibleByDefault !== false) return false;
  return severity === "disclaimer" || severity === "note";
}
```

Count only the additional warnings and notes inside **Advanced checks**. Expanding the section uses the same response. When grouping repeated findings, include `tier`, `visibleByDefault` and `severity` along with the `code` and `message` so that a visible finding stays visible.

### Explain a socket conflict

An AM4 CPU paired with an AM5 motherboard produces `status: "evaluated"` and an `overallStatus` of `INCOMPATIBLE`. The socket finding has `tier: "core"`, `severity: "error"` and `visibleByDefault: true`.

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

`summary.overallStatus` covers both tiers. `INCOMPATIBLE` means a conflict was found. For `COMPATIBLE_WITH_DISCLAIMERS`, show **Needs review** even when all the warnings are collapsed. `COMPATIBLE` means the evaluated checks passed.

When `summary.coverageStatus` is `awaitingSelection`, use `summary.missingCategories` to show which parts are still needed. A partial build can already contain a definite conflict. Keep the conflict and the incomplete coverage visible together. A status of `complete` means no checks are waiting for more parts. Individual checks may still have warnings about missing specifications.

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
