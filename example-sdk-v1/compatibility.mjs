// Keep in sync with the Render API's CompatibilityCategory values.
export const compatibilityCategories = [
  "CPU",
  "Motherboard",
  "CPUCooler",
  "PCCase",
  "Storage",
  "GPU",
  "PSU",
  "RAM",
  "CaseFan"
];

// The editor identifies installed catalog rows by ID. The compatibility API expects public IDs and one row per purchase.
export async function checkInstalledParts({
  installed,
  includeAdvanced,
  catalogOrigin,
  renderOrigin,
  environment,
  apiKey,
  fetchApi = fetch
}) {
  if (includeAdvanced !== undefined && typeof includeAdvanced !== "boolean") {
    return { status: 400, body: { error: "includeAdvanced must be a boolean." } };
  }
  if (
    !Array.isArray(installed) ||
    !installed.length ||
    installed.length > 64 ||
    installed.some(
      (row) =>
        !/^[\da-f]{24}$/i.test(row?.partId) || !Number.isSafeInteger(row.count) || row.count < 1 || row.count > 2048
    )
  ) {
    return { status: 400, body: { error: "Choose up to 64 installed products." } };
  }
  const url = new URL("/trpc/parts.getPartsByDbIds", catalogOrigin);
  url.searchParams.set("input", JSON.stringify({ ids: installed.map((row) => row.partId) }));
  const lookup = await fetchApi(url, { redirect: "error" });
  if (!lookup.ok) throw new Error("Catalog lookup failed");
  const { result } = await lookup.json();
  const byId = new Map(result.data.map((part) => [part.community_id, part]));
  const parts = [];
  const inputPartIds = [];
  for (const { partId, count } of installed) {
    const part = byId.get(partId);
    if (part?.part_category && !compatibilityCategories.includes(part.part_category)) continue;
    if (!part?.part_category || !part.buildcores_id)
      return {
        status: 422,
        body: { error: "An installed product is missing from the public catalog." }
      };
    // The viewer exposes a RAM instance per stick. Other installed rows represent one purchase each.
    const units = part.part_category === "RAM" ? (part.v2Fields?.modules?.quantity ?? 1) : 1;
    const purchases = count / units;
    if (!Number.isSafeInteger(purchases) || purchases < 1) {
      return {
        status: 422,
        body: { error: "The installed memory count does not match the catalog kit size." }
      };
    }
    if (parts.length + purchases > 64)
      return { status: 400, body: { error: "A build check supports up to 64 purchases." } };
    for (let i = 0; i < purchases; i++) {
      parts.push({ category: part.part_category, buildcoresId: part.buildcores_id });
      inputPartIds.push(partId);
    }
  }
  if (!parts.length) return { status: 422, body: { error: "Select a PC component to check compatibility." } };
  const response = await fetchApi(new URL("/part-details/compatibility", renderOrigin), {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    redirect: "error",
    body: JSON.stringify({ environment, parts, includeAdvanced })
  });
  if (response.ok) return { status: 200, body: { ...(await response.json()), inputPartIds } };
  if (response.status === 429) return { status: 429, body: { error: "Too many checks. Try again shortly." } };
  if (response.status === 400)
    return {
      status: 400,
      body: { error: "The compatibility engine could not evaluate these installed parts." }
    };
  throw new Error("Compatibility service unavailable");
}
