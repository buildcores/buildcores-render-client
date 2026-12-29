---
title: Catalog mapping
description: Match your products to BuildCores IDs and retrieve specifications.
---

# Catalog mapping

The viewer uses public **BuildCores IDs**. Match your product variants once and
store each accepted ID alongside its SKU in your catalog. Your shop SKU is not
a lookup identifier: resolve its UPC, EAN, or ASIN, then retain the mapping.

Send the requests below from your backend to
**https://www.renderapi.buildcores.com**, with:

```http
Authorization: Bearer <STAGING_API_KEY>
Content-Type: application/json
```

Use `environment: "staging"` for testing and `"prod"` with a production key.
Both environments read the same public catalog.

## Match UPC, EAN, or ASIN

Send 1–100 identifiers to `POST /part-details/resolve`:

```json
{
  "environment": "staging",
  "identifiers": [
    { "type": "upc", "value": "YOUR_12_DIGIT_UPC" },
    { "type": "ean", "value": "YOUR_8_OR_13_DIGIT_EAN" },
    { "type": "asin", "value": "YOUR_10_CHARACTER_ASIN", "marketplace": "US" }
  ]
}
```

Replace the placeholders with your identifiers. Keep them as strings to preserve
leading zeroes. ASINs require a marketplace; UPC/EAN inputs do not accept one.

Each entry in `results` contains `status`, `matchCount`, and `matches`:

| Status      | Meaning                                                      |
| ----------- | ------------------------------------------------------------ |
| `matched`   | One matching product; review and store its `buildcoresId`    |
| `not_found` | No match in the current catalog                              |
| `ambiguous` | Multiple matches; choose only after reviewing the candidates |

Results follow input order. `matchCount` reports all matches; `matches` includes
up to 20 candidates. Missing catalog identifiers can produce `not_found`.

## Read product details

Send 1–100 public IDs to `POST /part-details/by-ids`:

```json
{
  "environment": "staging",
  "ids": ["YOUR_CASE_BUILDCORES_ID", "YOUR_GPU_BUILDCORES_ID"],
  "includeSpecs": true
}
```

The response contains `parts` and `notFoundIds`. Each product includes its
category, name, image, and `has3dModel`. Specifications are included by default;
set `includeSpecs: false` for summaries. For identifier lookup, specifications
are opt-in with `includeSpecs: true`.

## Unmatched products and missing models

**No catalog match.** The `parts` field in `editor.pc.load()` requires public
BuildCores IDs. An unknown ID rejects the load. For a retailer SKU without a
match, add one `{ category, sku, name }` entry per unit to `unmatchedParts`.
Show these items as unchecked in your list. They stay out of the 3D scene and
the [compatibility check](./compatibility.md#check-a-proposed-build).

**Catalog match without a 3D model.** Check `has3dModel` before loading a
product. In `editor.pc.load()`, you can pass `placeholders: { GPU: [true, false] }`
to request a placeholder for the first of two graphics cards. To change one
after loading, use `editor.parts.setPlaceholder({ instanceId, placeholder: true })`.
An enabled product model takes priority. A placeholder may be a label only.
Always use the selected product's ID for compatibility and checkout.

## Load the viewer

```js
await editor.pc.load({
  parts: {
    PCCase: ["YOUR_CASE_BUILDCORES_ID"],
    GPU: ["YOUR_GPU_BUILDCORES_ID"]
  }
});
```

Use category names and arrays of public IDs. For individual part edits, use the
[catalog `id` returned by `searchParts`](./client-reference.md#use-the-right-identifier).

Your backend can use the same public BuildCores IDs to [check a proposed build](./compatibility.md#check-a-proposed-build).
The default check covers 12 Core rules. Add `"includeAdvanced": true` to the
compatibility request body for all 34 rules.
