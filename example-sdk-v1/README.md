# PC Build and Setup Builder samples

A minimal, light-mode PC builder with plain JavaScript, a Node backend, and the
hosted BuildCores 3D viewer. No React, package installation, or build step is required.

The storefront supplies its own controls for parts, fans, RGB, rendering, and
Setup products. The iframe keeps camera interaction, BuildCores branding,
disclaimer, and save feedback.

## Run locally

Requires Node 22+ and your BuildCores staging API key and key ID.

From the repository root:

```bash
cd example-sdk-v1
cp config.example.json config.json
```

The sample opens on **PC Build**. Choose **Setup Builder** below the viewer to open the desk.
To change the PC parts, use public BuildCores IDs in `config.json`.
Use [Catalog mapping](https://buildcores.github.io/buildcores-render-client/sdk/catalog/)
to map your products. The API host is `https://www.renderapi.buildcores.com`.

Set your BuildCores API key as `BUILDCORES_API_KEY` and your key ID as
`BUILDCORES_API_KEY_ID` in the server process environment, then run:

```bash
node server.mjs config.json
```

Open [localhost:3090](http://localhost:3090). Use this exact origin; if you
change it, update `merchantOrigin` in the config. `npm start` runs the same server
with `config.json`.

Startup registers your storefront origin and sets `embed.hideUi: true` for your
BuildCores account. This hides built-in controls across all your staging and
production embeds.

## PC configuration

The default `source: { "kind": "pc" }` loads `preset.parts` and optional visual
settings through `editor.pc.load()`. No share code or saved build is needed.
Edits stay in the browser; refreshing restores the preset. Your application can
save the unchanged JSON from `editor.pc.export()` and restore it with
`editor.pc.restore(snapshot)`.

Open **Parts**, **RGB lighting**, **Case fans**, or **Scene** to try each feature.
**Model options** discovers model-specific controls. Only one section opens at a
time; **SDK activity** shows the commands sent to the viewer.

The default PC pairs a Ryzen 5 7600X, B650 motherboard, DDR5, RTX 5070 Founders Edition, 1000 W PSU and Samsung 990 Pro SSD. Its NZXT H9 Flow has a top-mounted Arctic Liquid Freezer III 360 and three factory-installed side fans. The CPU and SSD participate in compatibility checks and have no standalone meshes.

**Run feature demo** checks enabled 3D model availability, changes the GPU, places and flips a fan, adjusts RGB and the scene,
and resets the camera. It needs a case with authored fan slots, an available
replacement GPU, and a compatible fan. Optional `catalogQueries` can set search
defaults, such as `{ "GPU": "GeForce", "CaseFan": "120" }`.

## Setup Builder sample

The second tab opens an editable copy of a [published setup](https://www.buildcores.com/setup/ABIJEty9I?view=setup).
The layout pairs a desktop PC and a single monitor with the Logitech PRO X2 SUPERSTRIKE
from the BuildCores blue-lit desk preview. Choose **Try blue lighting**, hide the monitor, or
select **Inspect PC** to see the PC inside this setup. **Full setup** returns to the desk.

The two samples have separate registrations. The merchant server signs a new
session only the first time each viewer opens on the page. Opening both counts
as two admissions. Switching back reuses the existing iframe and keeps your edits.
PC changes reset on refresh. Setup edits autosave to a guest copy and leave the
published setup unchanged.

To use your own desk, change `setupSample.shareCode` to an authorized Setup share code
and restart the server. Remove `setupSample` for a PC-only demo. If the server
cannot register the Setup, it logs a warning and the PC sample stays available.

## Single saved PC or Setup

Use `config.saved.example.json` as the template instead. Set `source.shareCode`
to a Build owned by your BuildCores account or an authorized published Build. **Setup Builder mode is in beta.**
For desk products and positioning, set `source.kind` to `"setup"` and use an authorized Setup containing
a PC. Your account must also be authorized for any attached PCs.

Saved mode autosaves changes and reopens the same guest configuration after a
refresh. Keep `preset` out of saved-mode configuration so reopening does not
replace the saved edits. Setup controls are enabled only for a Setup source.

## How it works

| File                                    | Purpose                                                                           |
| --------------------------------------- | --------------------------------------------------------------------------------- |
| `server.mjs`                            | Read config and server credentials, provision the embed, and start the server     |
| `merchant.mjs`                          | Register the viewer, sign grants, manage guest sessions, and serve the storefront |
| `public/storefront.mjs`                 | Connect the hosted SDK and drive the viewer from storefront controls              |
| `public/index.html`, `public/style.css` | Storefront markup and styles                                                      |

The sample implements `POST /api/editor/open` and `POST /api/editor/renew`.
These are the same contracts described in the documentation under
`/api/buildcores/editor/open` and `/api/buildcores/editor/renew`; the sample uses
shorter route names.

The backend keeps your BuildCores API key private. An HttpOnly guest cookie identifies the
visitor; no shopper login is required. Renewal checks that the visitor owns the
session and preserves its identity. The SDK connects before the iframe loads.

Guest sessions and their signing secret live in memory. Restarting the server
or clearing cookies starts a new guest. In saved mode, earlier configurations
remain on BuildCores servers. For your shop, use your normal guest/customer cart
identity, persistent session store, and access limits. This sample binds to
loopback and includes no checkout.

## Check the sample

```bash
npm run check
npm test
```

These check syntax, compatibility requests, and sample registration and renewal.
Rendering requires the configured API access and valid product IDs.

Adapted from [BuildCoresBase PR #1961](https://github.com/buildcores/BuildCoresBase/pull/1961),
`examples/render-embed-retailer` at `c4b29467cf28c4ec1472484c2a2e52459018a588`.
The SDK controls and session flow come from that sample; the interface is simplified
and uses light mode. The default config selects stateless PC mode, with a separate
saved-PC/Setup example.

## PC Compatibility Engine (Beta)

**Include advanced checks** starts unchecked. The sample runs the same 12 Core rules as the BuildCores app. Nine can report conflicts. The other three warn about RAM capacity or slot limits.

With at least one supported PC part installed, the storefront calls `POST /api/compatibility` when the PC opens, when parts change and whenever you change the checkbox.

- Select **Include advanced checks** to run all 34 rules. The panel shows every conflict first with the affected products, then all warnings and notes, including Advanced findings.
- Clear the checkbox to request only Core checks again. The response has no Advanced findings. The verdict, coverage and missing categories reflect the selected rules.
- Open **Compatibility Details** to see the current findings by product. This makes no request. Lighting and camera changes also reuse the result.

**Needs review** flags warnings. The panel shows incomplete coverage alongside any conflicts and lists missing parts when available.

Only the nine [supported PC categories](../docs/sdk/compatibility.md#check-a-proposed-build) participate. Monitors and accessories stay in the viewer. Unmatched retailer SKUs and placeholders outside the supported categories appear separately as unchecked.

The merchant server maps installed catalog IDs to public BuildCores IDs and counts RAM sticks by purchased kit. It forwards the checkbox value as `includeAdvanced` to `POST /part-details/compatibility` using its server-side Render API key.

In your own integration, omit the JSON boolean `includeAdvanced` or send `false` for Core checks. To keep all 34 rules, send `"includeAdvanced": true` in every request body. See [Core and Advanced checks](../docs/sdk/compatibility.md#core-and-advanced-checks) for examples.

For a local BuildCores API, set `catalogApiOrigin` in the server configuration. It defaults to `https://api.buildcores.com`.

The checkbox leaves **Parts** search filters unchanged. Select **Find replacements for this part** to exclude the selected installed instance when shopping for its replacement.
