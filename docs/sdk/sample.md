---
title: 3D PC Builder Sample
description: Try PC compatibility checks and switch between PC Build and Setup Builder in the iframe SDK sample.
---

# 3D PC Builder Sample

The sample opens with a Ryzen 5 7600X, DDR5, an RTX 5070 Founders Edition, and a 1000 W power supply. Its NZXT H9 Flow has a top-mounted 360 mm AIO and three side fans. A 2 TB Samsung 990 Pro is included in the build.
Choose **Setup Builder** below the 3D preview to try a full desk setup, switch
to blue lighting, and arrange peripherals. **PC Build** returns to the standalone PC.

The `example-sdk-v1` folder includes the viewer controls and Node backend.
It uses plain JavaScript and Node 22+, with no React or package installation.

## Run it

Run these commands from the repository root.

```bash
cd example-sdk-v1
cp config.example.json config.json
```

1. Set your BuildCores API key as `BUILDCORES_API_KEY` and your key ID as
   `BUILDCORES_API_KEY_ID` in the server process environment.
2. Run `node server.mjs config.json`, then open [localhost:3090](http://localhost:3090).

Startup registers your storefront origin and hides the built-in controls for your
BuildCores account, across all your staging and production embeds.

Open **Parts** to replace a component. **Run feature demo** chooses replacements with enabled 3D models.

The PC sample keeps edits in the page. [Setup Builder (Beta)](./setup-builder.md)
autosaves a separate guest copy of the registered Setup. Each sample opens
its own viewer on first use, so trying both counts as two admissions. Switching
between them reuses both sessions. Set `setupSample.shareCode` to use your own
authorized desk or remove `setupSample` to keep only the PC demo.

Use `config.saved.example.json` for a single saved PC or Setup.
See the sample's `README.md` for configuration.

## Read the compatibility results

**Compatibility Status** updates when the PC opens and whenever installed parts change. **Include advanced checks** starts unchecked, so the sample runs only the 12 Core rules.

1. Select **Include advanced checks** to request [all 34 rules](./compatibility.md#core-and-advanced-checks) with `"includeAdvanced": true`. The panel shows every conflict first, with the affected products, followed by all warnings and notes from both tiers.
2. Open **Compatibility Details** to view the same findings by product. Opening or closing it makes no request.
3. Clear the checkbox to send a new request with `"includeAdvanced": false`. The result contains no Advanced findings. Part search filters stay the same throughout.

The verdict and coverage reflect the selected rules. **Needs review** flags warnings, including failed RAM capacity or slot checks. The panel lists missing categories alongside any conflicts and shows unchecked placeholders separately.

## What is included

- 3D viewers with storefront controls for parts, fans, RGB, scene settings and desk products.
- A Node backend that registers the viewer, signs tokens, and handles guest sessions.
- Working `/api/editor/open` and `/api/editor/renew` endpoints.
- A **Run feature demo** button and collapsible SDK activity log.

The sample uses shorter endpoint paths than the [Browser quickstart](./quickstart.md).
The request and response contracts are the same. Replace the in-memory guest
sessions with your shop's session store when integrating it.
