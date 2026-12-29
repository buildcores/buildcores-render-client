# Changelog

## Iframe SDK

### v1.1 — December 2026

The PC Compatibility Engine (Beta) filters part searches and identifies conflicts
by product. Whole-build checks default to 12 Core rules. To include the 22
Advanced checks, send `"includeAdvanced": true` on each request.

See the [full release notes](./docs/sdk/changelog.md) for side-by-side examples,
the updated sample, catalog matching, session recovery and improvements to
cloud rendering visuals and performance.

## Cloud SDK Beta

The following releases apply to the `@buildcores/render-client` React package.

### [1.7.0] - 2026-03-05

#### Added

- Added session-based API authentication via `apiConfig.authMode = "session"` and `apiConfig.getRenderSessionToken`, with automatic token reuse and refresh-on-401 behavior.
- Added render environment controls across the SDK request types and component props: `scene`, `showBackground`, `winterMode`, and `springMode`.
- Added `screenshot_url` to render job status responses.
- Exported additional SDK types including `RenderScene`, `RenderJobCreateResponse`, and `RenderJobStatusResponse`.

#### Changed

- Updated `BuildRender` and `useSpriteRender` to pass environment and composition options consistently for both parts-based and share-code rendering flows.
- Updated `createRenderByShareCodeJob`, async render job creation, and experimental render endpoints to forward the new environment options.
- Expanded the docs and Vite example app to demonstrate session auth and the new scene/background/season controls.

#### Deprecated

- Legacy browser API key auth remains supported for compatibility, but session auth is now the recommended integration mode.
