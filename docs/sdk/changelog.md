---
title: Iframe SDK changelog
description: SDK v1.1 release notes for Core and Advanced compatibility checks, part search, the 3D PC Builder Sample and cloud rendering.
---

# Iframe SDK changelog

Keep your existing `customer-sdk.js` import. The [hosted SDK](./overview.md#hosted-sdk)
updates at the same URL and does not support version pinning.

## v1.1 — PC Compatibility Engine (Beta)

December 2026 · [Compatibility checks](#core-and-advanced-checks) · [Cloud rendering](#cloud-rendering-visuals-and-performance)

### Core and Advanced checks

The PC Compatibility Engine now runs **Core checks** by default and offers
optional [**Advanced checks**](./compatibility.md#core-and-advanced-checks).

Compatibility is still in beta and may change. We plan to finalize it in **Q1 2027**.

### Part search and catalog matching

The [part picker and search API](./compatibility.md#find-parts-for-the-active-pc)
filter out known conflicts based on the parts already installed.
If a product lacks a 3D model, you can display a
[placeholder](./catalog.md#unmatched-products-and-missing-models) while keeping
the product's specifications. Products without a catalog match appear separately.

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
