---
title: 3D PC Builder Sample
description: Try SDK v1.0 features in a minimal, light-mode PC builder.
---

# 3D PC Builder Sample

The sample opens with a Ryzen 5 7600X, DDR5, an RTX 5070 Founders Edition, and a 1000 W power supply. Its NZXT H9 Flow has a top-mounted 360 mm AIO and three side fans. A 2 TB Samsung 990 Pro is included in the build.
Setup Builder (Beta) adds desk products and positioning.

The `example-sdk-v1` folder includes the viewer controls and Node backend.
It uses plain JavaScript and Node 22+, with no React or package installation.

## Run it

From the repository root:

```bash
cd example-sdk-v1
cp config.example.json config.json
```

1. Set your BuildCores API key as `BUILDCORES_API_KEY` and your key ID as
   `BUILDCORES_API_KEY_ID` in the server process environment.
2. Run `node server.mjs config.json`, then open [localhost:3090](http://localhost:3090).

Startup registers your storefront origin and hides the built-in controls for your
BuildCores account, across all your staging and production embeds.

Open **Parts** to replace a component. **Compatibility Status** updates from the parts installed in the viewer. Open **Compatibility Details** to see which products are affected by a conflict and why. **Run feature demo** chooses replacements with enabled 3D models.

The default PC sample keeps edits in the browser. `config.saved.example.json`
also supports saved PCs and [Setup Builder (Beta)](./setup-builder.md).
See the sample's `README.md` for configuration.

## What is included

- A 3D iframe with storefront controls for parts, fans, RGB, and scene settings.
- A Node backend that registers the viewer, signs tokens, and handles guest sessions.
- Working `/api/editor/open` and `/api/editor/renew` endpoints.
- A **Run feature demo** button and collapsible SDK activity log.

The sample uses shorter endpoint paths than the [Browser quickstart](./quickstart.md);
the request and response contracts are the same. Replace the in-memory guest
sessions with your shop's session store when integrating it.
