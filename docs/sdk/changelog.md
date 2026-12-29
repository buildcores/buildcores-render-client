---
title: Iframe SDK changelog
description: SDK v1.1 release notes for Core and Advanced compatibility checks, part search, the 3D PC Builder Sample and cloud rendering.
---

# Iframe SDK changelog

Keep your existing `customer-sdk.js` import. The [hosted SDK](./overview.md#hosted-sdk)
updates at the same URL and does not support version pinning.

## v1.1 — PC Compatibility Engine (Beta)

December 2026 · [Compatibility checks](#core-and-advanced-checks) · [Cloud rendering](#cloud-rendering-visuals-and-performance)

Shoppers can now see which parts conflict and why. The [updated sample](./sample.md#read-the-compatibility-results)
checks the PC when it opens and whenever a shopper changes parts. Your backend
can also check a cart before anyone opens the viewer.

**Upgrading an existing integration?** [`POST /part-details/compatibility`](./compatibility.md#core-and-advanced-checks) now
defaults to the same 12 Core checks as the BuildCores app. To keep all 34 checks,
send `"includeAdvanced": true` alongside `parts` on every request.

### Core and Advanced checks

**Core runs by default.** Omit `includeAdvanced` or set it to `false`. Nine
checks can mark a build incompatible. The other three warn about RAM slots
and capacity. An advisory alone never makes a build incompatible.

- **CPU and motherboard** — The CPU socket must match the board, and the board's form factor must fit the case.
- **Memory** — The motherboard must support the RAM generation and module form factor. The API warns when modules outnumber slots or when total memory exceeds the CPU or motherboard limit.
- **Clearance** — GPU length, air cooler height and PSU length must fit the case.
- **Power** — The power supply (PSU) must fit the case's mounting bracket and cover the build's estimated power draw.

**Advanced adds 22 checks.** Set `includeAdvanced` to `true` to run both groups.
Results depend on the available component and layout data.

- **CPU and motherboard** — CPU support for the board revision and BIOS, case support for rear-facing motherboard connectors, and usable integrated video output.
- **Cooling** — Cooler availability, socket support on the CPU and motherboard, mounting hardware and thermal capacity. Fan and radiator size checks use the mounts documented for the case layout.
- **Memory** — CPU support for the DDR generation, memory controller limits, module population, operating speed and tested configurations.
- **Graphics and storage** — GPU slot placement, PCIe lanes and link speed, M.2 and SATA connections, and conflicts over shared slots and ports.
- **Power and wiring** — GPU manufacturer PSU recommendations, power cables, fan and pump headers, lighting and front-panel connections.

Turning on Advanced checks can change the verdict, findings, coverage and
missing categories. For example, Core checks RAM generation against the
motherboard. Advanced also checks it against the CPU, so shoppers can see a
conflict before they choose a board.

| Parts selected                       | Core only       | Core + Advanced      |
| ------------------------------------ | --------------- | -------------------- |
| LGA1851 CPU on an AM5 board          | Socket conflict | Socket conflict      |
| 340 mm GPU, 315 mm case limit        | GPU too long    | GPU too long         |
| 165 mm air cooler, 159 mm case limit | Cooler too tall | Cooler too tall      |
| Four RAM modules, two slots          | Slot warning    | Slot warning         |
| DDR5-only CPU, DDR4 RAM, no board    | Awaiting board  | CPU and RAM conflict |

### Show shoppers what needs attention

Watch for changes to installed parts in [`onChange`](./client-reference.md#connection-options).
When the selection changes, [check the build](./compatibility.md#send-a-request)
from your backend using public BuildCores IDs. Each finding includes a message,
severity and tier. Match `affectedInstanceIds` to `instances[].instanceId`,
then use each instance's `inputIndex` to [highlight the affected products](./compatibility.md#explain-a-socket-conflict).

Read `summary.overallStatus` alongside `summary.coverageStatus`. If coverage is
`awaitingSelection`, show `summary.missingCategories` alongside any conflicts.
If the API returns `unresolved`, correct the product mapping before showing a verdict.

In the sample, **Include advanced checks** starts unchecked. Toggling it
rechecks the same PC and shows all findings for the selected rules, with
conflicts first. **Compatibility Details** groups them by product without
another request. The sample checks nine PC component categories and skips
monitors and accessories.

### Part search and catalog matching

- The picker and [`editor.searchParts()`](./compatibility.md#find-parts-for-the-active-pc) filter known conflicts using installed parts. The `includeAdvanced` flag applies only to whole-build checks.
- When [replacing a RAM kit](./compatibility.md#replace-an-installed-ram-kit), pass `replaceInstanceId` so the other installed kits still count toward capacity.
- [Use a placeholder](./catalog.md#unmatched-products-and-missing-models) when a matched product lacks a 3D model. Compatibility still uses the selected product's specs. Unmatched SKUs stay on a separate, unchecked list.

### Cloud rendering visuals and performance

The [cloud rendering service](../technical-documentation.md) now uses the same
rendering engine as the interactive viewer for screenshots and 360° videos.

- Fans and radiators align with angled mounts. Liquid cooler tubes route around rear fans, and rear slot covers no longer obscure GPU ports on supported cases.
- Videos use evenly spaced camera angles for a steady rotation. A gradient backdrop makes dark parts easier to see in scenes with transparent backgrounds.
- Screenshot jobs load the rendering engine and build data in parallel. Screenshot and video capture now start when the scene is ready, removing a fixed startup delay.

### Testing and session recovery

- Staging embeds accept HTTP and HTTPS preview sites without an origin list. Production embeds still require exact origins by default. See [backend authentication](./authentication.md).
- Stalled editor requests now time out. Check `editor.getState()` before repeating an edit so you don't apply it twice.
- The sample keeps your edits when you switch between **PC Build** and **Setup Builder**. Opening both viewers counts as two admissions.

## v1.0 — Browser editor

November 2026

Embed a [3D PC builder](./quickstart.md) with built-in or custom controls.
Load a PC from catalog IDs, customize cooling and lighting, and export or
restore a PC snapshot. [Saved PCs and Setups](./client-reference.md#saved-configurations)
support autosave. [Setup Builder (Beta)](./setup-builder.md) lets shoppers
arrange PCs, desks, and peripherals in one workspace.
