---
title: Iframe SDK changelog
description: Changes to the hosted BuildCores browser SDK and the 3D PC Builder Sample.
---

# Iframe SDK changelog

Keep your existing `customer-sdk.js` import. The [hosted SDK](./overview.md#hosted-sdk)
updates at the same URL and does not support version pinning.

## v1.1 — PC Compatibility Engine (Beta)

December 2026

**Filter searches by installed parts.** The built-in picker and
[`editor.searchParts()`](./compatibility.md#find-parts-for-the-active-pc)
now filter out known conflicts, such as AM4 CPUs for an AM5 motherboard.
When [replacing a RAM kit](./compatibility.md#replace-an-installed-ram-kit),
pass `replaceInstanceId` to exclude only the kit being removed.

**Check a whole build.** Your backend can call
[`POST /part-details/compatibility`](./compatibility.md#check-a-proposed-build)
with public BuildCores IDs, even before opening the viewer. The result
identifies conflicts, affected parts, and missing selections. If a part ID is
unresolved, correct the mapping before showing a verdict.

**Handle [missing models and unmatched SKUs](./catalog.md#unmatched-products-and-missing-models).**
Choose a placeholder for each purchase without changing which product gets
checked. Products without a catalog match stay in a separate, unchecked list.

**Try it in the [3D PC Builder Sample](./sample.md).** Change an installed part
and open **Compatibility Details** to see which products conflict and why.
The sample checks nine PC component categories and skips monitors and accessories.
You can also switch between **PC Build** and **Setup Builder** without losing
edits. Opening both viewers counts as two admissions.

## v1.0 — Browser editor

November 2026

Embed a [3D PC builder](./quickstart.md) with built-in or custom controls.
Load a PC from catalog IDs, customize cooling and lighting, and export or
restore a PC snapshot. [Saved PCs and Setups](./client-reference.md#saved-configurations)
support autosave. [Setup Builder (Beta)](./setup-builder.md) lets shoppers
arrange PCs, desks, and peripherals in one workspace.
