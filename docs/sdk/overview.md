---
title: BuildCores SDK v1.1
description: Accurate 3D PC models, maintained hardware specs, and fast browser rendering for your website.
slug: /
hide_table_of_contents: true
---

import Link from "@docusaurus/Link";
import SdkBenefits from "@site/src/components/SdkBenefits";

# BuildCores SDK v1.1

Embed a 3D PC or setup builder on your site. Use the built-in controls or
connect your own storefront to the viewer.

[New in v1.1](./changelog.md) — The PC Compatibility Engine (Beta) filters
part searches and explains conflicts. Whole-build checks run 12 Core rules by
default. [Enable all 34 rules](./changelog.md#core-and-advanced-checks)
to include Advanced checks for BIOS support, cooling and wiring. The release notes also cover
[cloud rendering improvements](./changelog.md#cloud-rendering-visuals-and-performance).

<Link className="button button--primary" to="/sdk/get-started/">Get started</Link>

<SdkBenefits />

## Hosted SDK

API base URL: **https://www.renderapi.buildcores.com**

Browser module:

```text
https://www.renderapi.buildcores.com/embed-assets/customer-sdk.js
```

Load it directly with a JavaScript module import. No React dependency or npm
installation is required.

## Guides

- [Browser quickstart](./quickstart.md): add a viewer to your page.
- [PC Compatibility Engine (Beta)](./compatibility.md) covers compatible part searches and whole-build checks.
- [Setup Builder (Beta)](./setup-builder.md): add PCs and desk products to a saved workspace.
- [3D PC Builder Sample](./sample.md): run a complete browser and backend example.
- [Backend authentication](./authentication.md): register an embed and issue access tokens.
- [SDK reference](./client-reference.md): edit configurations and save changes.
- [Catalog mapping](./catalog.md): connect your products to BuildCores IDs.
