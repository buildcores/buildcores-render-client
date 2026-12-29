const $ = (id) => document.getElementById(id);
export let editor;
let state;
let cooling;
let products = [];
let checkedSelection;
let compatibilityCategories;
let descriptors = [];
let sdk;
let catalogQueries = {};
const samples = new Map();
const PC = "pc";
const SETUP = "setup";
const CORE = "core";
const ADVANCED = "advanced";
const ERROR = "error";
const DISCLAIMER = "disclaimer";
const NOTE = "note";
const findingLabels = { [ERROR]: "Conflict", [DISCLAIMER]: "Warning", [NOTE]: "Note" };
const pcSubtitle = $("subtitle").textContent;
let currentSample;

function errorMessage(error) {
  let message = "The demo request could not be completed";
  if (error instanceof Error) message = error.message;
  return message
    .replace(/https?:\/\/[^\s"'<>]+/g, "[service URL]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[grant]")
    .replace(/Bearer\s+[^\s"']+/gi, "[credential]");
}

async function api(path, body) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {})
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => ({}));
    throw new Error(failure.error || `Merchant backend request failed (${response.status})`);
  }
  return response.json();
}

function activity(method, input, result) {
  const item = document.createElement("li");
  let detail = "";
  if (input) detail = ` ${JSON.stringify(input)}`;
  let outcome = "complete";
  if (typeof result?.revision === "number") {
    const status = result.mode === sdk.RenderEmbedMode.Stateless ? "updated" : "saved";
    outcome = `${status} · revision ${result.revision}`;
  }
  item.textContent = `${method}${detail} → ${outcome}`;
  $("activity").prepend(item);
  while ($("activity").children.length > 40) $("activity").lastElementChild.remove();
}

function options(id, rows, value, label, empty) {
  const select = $(id);
  const previous = select.value;
  select.replaceChildren();
  for (const row of rows) select.add(new Option(label(row), value(row)));
  if (!rows.length) select.add(new Option(empty, ""));
  if (rows.some((row) => value(row) === previous)) select.value = previous;
}

function update(next) {
  state = next;
  $("revision").textContent = `Configuration ${next.buildId.slice(-6)} · revision ${next.revision}`;
  const failed = next.saveStatus === sdk.RenderEmbedSaveStatus.FAILED;
  const stateless = next.mode === sdk.RenderEmbedMode.Stateless;
  if (stateless) $("connection").textContent = "Connected · Changes stay in this page";
  else $("connection").textContent = failed ? "Save failed — reload to recover" : "Connected · Autosave on";
  $("persistence-note").textContent = stateless
    ? "Refresh resets to your preset."
    : "Every change saves automatically.";
  options(
    "build",
    next.builds,
    (build) => build.id,
    (build) => build.name,
    "No PC in this source"
  );
  if (next.view.buildId && next.view.mode === sdk.ViewerViewMode.BUILD) $("build").value = next.view.buildId;
  renderInstances();
  const inSetup = next.view.mode === sdk.ViewerViewMode.SETUP;
  $("compatibility").hidden = inSetup;
  $("pc-parts").hidden = inSetup;
  $("pc-fans").hidden = inSetup;
  if (!inSetup) void checkCompatibility();
  $("setup-parts").hidden = !next.setup;
  $("setup-controls").disabled = !next.setup;
  if (next.setup) {
    $("view-build").disabled = !inSetup || !next.builds.length;
    $("view-setup").disabled = inSetup;
    $("setup-note").textContent = inSetup
      ? "Choose an item or drag it in the viewer."
      : "Inspecting the PC from this setup.";
    const previousEntity = $("entity").value;
    options(
      "entity",
      next.setup.entities,
      (entity) => entity.entityId,
      (entity) => `${entity.name}${entity.enabled ? "" : " (hidden)"}`,
      "No setup items"
    );
    if (!previousEntity) {
      const keyboard = next.setup.entities.find((item) => item.category === "Keyboard");
      if (keyboard) $("entity").value = keyboard.entityId;
    }
    renderEntityActions();
  }
  $("quality").value = next.renderPreferences.engine.modelSettings.quality;
  $("grid").checked = next.renderPreferences.environment.showGrid;
  $("background").checked = next.renderPreferences.environment.showBackground;
}

function renderEntityActions() {
  const item = state.setup.entities.find((entry) => entry.entityId === $("entity").value);
  for (const id of ["replace-product", "copy-product", "remove-product"]) $(id).disabled = !item?.buildcoresId;
  $("toggle-product").disabled = !item;
  $("toggle-product").textContent = item?.enabled ? "Hide" : "Show";
  $("position-product").disabled = !item || Boolean(item.parentId);
}

function selectedBuild() {
  const build = state.builds.find((entry) => entry.id === $("build").value);
  if (!build) throw new Error("Select a PC in this configuration first");
  return build;
}

function renderInstances() {
  const build = state.builds.find((entry) => entry.id === $("build").value);
  const installed = (build?.parts ?? []).filter((part) => part.category === $("part-category").value);
  options(
    "instance",
    installed,
    (part) => part.instanceId,
    (part) => (part.placeholder ? `${part.name} (placeholder)` : part.name),
    "No installed component"
  );
}

function required(id) {
  const value = $(id).value;
  if (!value) throw new Error("Choose an available item first");
  return value;
}

async function call(method, input, run) {
  const result = await run();
  activity(method, input, result);
  if (result?.builds) update(result);
  return result;
}

async function syncLighting() {
  const available = await editor.configuration.discover();
  let descriptor = available.find(
    (entry) => entry.id === sdk.ViewerConfigurationId.SETUP_SCENE_LIGHTING && entry.editable
  );
  if (!descriptor) {
    descriptor = available.find(
      (entry) =>
        entry.id === sdk.ViewerConfigurationId.BUILD_LIGHTING || entry.id === sdk.ViewerConfigurationId.SETUP_LIGHTING
    );
  }
  const lighting = descriptor?.value.lighting;
  if (!lighting) return;
  if (typeof lighting.color === "string") $("rgb-color").value = lighting.color;
  if (typeof lighting.brightness === "number") {
    $("brightness").value = String(lighting.brightness);
    $("brightness-value").textContent = `${lighting.brightness}%`;
  }
}

function revealPreview() {
  // Browsers can suspend the offscreen iframe's camera animation while the SDK waits for it.
  document.querySelector(".preview").scrollIntoView({ block: "nearest" });
}

async function changeView(input) {
  revealPreview();
  await call("setView", input, () => editor.setView(input));
  if (input.mode === sdk.ViewerViewMode.BUILD) {
    await search("part");
    await refreshCooling();
  }
}

function setBusy(busy) {
  document.body.dataset.busy = String(busy);
  $("controls").disabled = busy || !state;
  $("tour").disabled = busy || !state;
  $("pc-sample").disabled = busy;
  $("setup-sample").disabled = busy;
}

async function act(run) {
  setBusy(true);
  $("error").hidden = true;
  try {
    await run();
    await syncLighting();
  } catch (error) {
    $("error").textContent = errorMessage(error);
    $("error").hidden = false;
  } finally {
    setBusy(false);
  }
}

function on(id, run) {
  $(id).addEventListener("click", () => void act(run));
}

async function search(kind) {
  const setup = kind === "setup";
  const category = $(setup ? "setup-category" : "part-category").value;
  const query = $(setup ? "setup-query" : "part-query").value || catalogQueries[category] || "";
  const input = { category, query };
  if (!setup) {
    const instanceId = $("instance").value;
    if (!instanceId) $("replacement-search").checked = false;
    $("replacement-search").disabled = !instanceId;
    if ($("replacement-search").checked) input.replaceInstanceId = instanceId;
    $("catalog").replaceChildren();
    $("add-part").disabled = true;
    $("replace-part").disabled = true;
  }
  const result = await call("searchParts", input, () => editor.searchParts(input));
  if (setup) products = result.parts;
  else {
    $("add-part").disabled = !result.parts.length || Boolean(input.replaceInstanceId);
    $("replace-part").disabled = !result.parts.length || !$("instance").value;
  }
  options(
    setup ? "setup-catalog" : "catalog",
    result.parts,
    (part) => part.id,
    (part) => part.name,
    "No matching products"
  );
}

async function refreshCooling() {
  if (!state.builds.length) return;
  cooling = await editor.cooling.get({ buildId: selectedBuild().id });
  options(
    "fan",
    cooling.available,
    (fan) => fan.partId,
    (fan) => fan.name,
    "Add a case fan to inventory"
  );
  renderSlots();
  const placed = cooling.slots.flatMap((slot) => slot.placements.map((fan) => ({ slot, fan })));
  options(
    "move-slot",
    cooling.slots,
    (slot) => slot.key,
    (slot) => slot.label,
    "No authored slots"
  );
  options(
    "placement",
    placed,
    (entry) => JSON.stringify({ slotKey: entry.slot.key, index: entry.fan.index }),
    (entry) => `${entry.slot.label}: ${entry.fan.name}${entry.fan.flipped ? " (flipped)" : ""}`,
    "No placed fans"
  );
}

function renderSlots() {
  const fan = cooling?.available.find((entry) => entry.partId === $("fan").value);
  const slots = cooling?.slots.filter((slot) => fan?.slotKeys.includes(slot.key)) ?? [];
  options(
    "fan-slot",
    slots,
    (slot) => slot.key,
    (slot) => slot.label,
    "No compatible slots"
  );
}

async function changePart(action) {
  const buildId = selectedBuild().id;
  const input = { buildId };
  if (action === "add") {
    input.category = $("part-category").value;
    input.partId = required("catalog");
  } else {
    input.instanceId = required("instance");
    if (action === "replace") input.partId = required("catalog");
  }
  await call(`parts.${action}`, input, () => editor.parts[action](input));
  await search("part");
  await refreshCooling();
}

async function changeFan(action) {
  const input = { buildId: selectedBuild().id };
  if (action === "place") {
    input.slotKey = required("fan-slot");
    input.partId = required("fan");
  } else {
    Object.assign(input, JSON.parse(required("placement")));
    if (action === "move") input.toSlotKey = required("move-slot");
  }
  await call(`cooling.${action}`, input, () => editor.cooling[action](input));
  await refreshCooling();
}

function entityTarget() {
  return {
    kind: sdk.ViewerTargetKind.INSTANCE,
    ownerId: state.setup.id,
    instanceId: required("entity")
  };
}

function selectedProduct() {
  const product = products.find((entry) => entry.id === required("setup-catalog"));
  if (!product) throw new Error("Find a setup product first");
  return { category: product.category, buildcoresId: product.buildcoresId };
}

async function discover() {
  let target;
  if (state.view.mode === sdk.ViewerViewMode.SETUP && $("entity").value) target = entityTarget();
  descriptors = await call("configuration.discover", target, () => editor.configuration.discover(target));
  descriptors = descriptors.filter((entry) => entry.editable);
  options(
    "descriptor",
    descriptors,
    (entry) => entry.id,
    (entry) => entry.label,
    "No editable controls"
  );
  showDescriptor();
}

function showDescriptor() {
  const descriptor = descriptors.find((entry) => entry.id === $("descriptor").value);
  $("configuration").value = JSON.stringify(descriptor?.value ?? {}, null, 2);
}

async function findModeledChoice(category, current) {
  const input = { category, query: catalogQueries[category] ?? "" };
  if (current) input.replaceInstanceId = current.instanceId;
  const { parts } = await call("searchParts", input, () => editor.searchParts(input));
  const choices = parts.filter((part) => part.id !== current?.partId);
  if (!choices.length) return;
  const { ids } = await api("/api/modeled-parts", {
    ids: choices.map((part) => part.buildcoresId)
  });
  return choices.find((part) => ids.includes(part.buildcoresId));
}

async function runDemo() {
  document.body.dataset.tour = "running";
  try {
    if (state.setup) await changeView({ mode: sdk.ViewerViewMode.BUILD, buildId: selectedBuild().id });
    const build = selectedBuild();
    const current = build.parts.find((part) => part.category === "GPU");
    const next = await findModeledChoice("GPU", current);
    if (!next) throw new Error("The tour needs a compatible replacement GPU with an enabled 3D model.");
    if (current) {
      const input = { buildId: build.id, instanceId: current.instanceId, partId: next.id };
      await call("parts.replace", input, () => editor.parts.replace(input));
    } else {
      const input = { buildId: build.id, category: "GPU", partId: next.id };
      await call("parts.add", input, () => editor.parts.add(input));
    }
    const modeledFan = await findModeledChoice("CaseFan");
    if (!modeledFan) throw new Error("The tour needs a compatible case fan with an enabled 3D model.");
    const addFan = { buildId: build.id, category: "CaseFan", partId: modeledFan.id };
    await call("parts.add", addFan, () => editor.parts.add(addFan));
    await refreshCooling();
    const fan = cooling.available.find((entry) => entry.partId === modeledFan.id && entry.slotKeys.length);
    if (!fan) throw new Error("The tour needs a case with authored fan slots and a compatible case fan");
    const input = { buildId: build.id, slotKey: fan.slotKeys[0], partId: fan.partId };
    await call("cooling.place", input, () => editor.cooling.place(input));
    await refreshCooling();
    const placement = cooling.slots.find((slot) => slot.key === input.slotKey).placements.at(-1);
    const flip = { buildId: build.id, slotKey: input.slotKey, index: placement.index };
    await call("cooling.flip", flip, () => editor.cooling.flip(flip));
    await call("rgb.set", { color: "#8cffb5", brightness: 80 }, () =>
      editor.rgb.set({ color: "#8cffb5", brightness: 80 })
    );
    const preferences = {
      engine: { modelSettings: { quality: "medium" } },
      environment: { showGrid: true }
    };
    await call("setRenderPreferences", preferences, () => editor.setRenderPreferences(preferences));
    if (state.setup) {
      await changeView({ mode: sdk.ViewerViewMode.SETUP });
      const product = await findModeledChoice("Keyboard");
      if (product) {
        const input = { category: product.category, buildcoresId: product.buildcoresId };
        const before = new Set(state.setup.entities.map((entity) => entity.entityId));
        await call("setup.addProduct", input, () => editor.setup.addProduct(input));
        const added = state.setup.entities.find((entity) => !before.has(entity.entityId));
        if (added) {
          await call("setup.setVisibility", { entityId: added.entityId, enabled: false }, () =>
            editor.setup.setVisibility({ entityId: added.entityId, enabled: false })
          );
          await call("setup.setVisibility", { entityId: added.entityId, enabled: true }, () =>
            editor.setup.setVisibility({ entityId: added.entityId, enabled: true })
          );
        }
      }
    }
    await call("resetCamera", undefined, () => editor.resetCamera());
    await refreshCooling();
    document.body.dataset.tour = "complete";
  } catch (error) {
    document.body.dataset.tour = "failed";
    throw error;
  }
}

function listItem(text) {
  const item = document.createElement("li");
  item.textContent = text;
  return item;
}

function groupFindings({ summary, instances, inputPartIds }) {
  const partByInstance = new Map(instances.map(({ instanceId, inputIndex }) => [instanceId, inputPartIds[inputIndex]]));
  // A kit can yield the same finding for several sticks. Keep every affected product in the explanation.
  const grouped = new Map();
  for (const finding of summary.findings) {
    const { code, message, severity, tier, visibleByDefault } = finding;
    const key = JSON.stringify([code, message, severity, tier, visibleByDefault]);
    if (!grouped.has(key)) grouped.set(key, { ...finding, partIds: new Set() });
    const { partIds } = grouped.get(key);
    for (const id of finding.affectedInstanceIds ?? []) partIds.add(partByInstance.get(id));
  }
  return [...grouped.values()];
}

function showCheckStatus(element, findings, incomplete, overallStatus) {
  if (overallStatus === "INCOMPATIBLE" || findings.some((item) => item.severity === ERROR)) {
    element.dataset.status = "incompatible";
    element.textContent = "Incompatible";
  } else if (overallStatus === "COMPATIBLE_WITH_DISCLAIMERS" || findings.some((item) => item.severity === DISCLAIMER)) {
    element.dataset.status = "warning";
    element.textContent = "Needs review";
  } else if (incomplete) {
    element.dataset.status = "incomplete";
    element.textContent = "Incomplete";
  } else if (findings.length) {
    element.dataset.status = "note";
    element.textContent = "See notes";
  } else if (overallStatus === "COMPATIBLE") {
    element.dataset.status = "compatible";
    element.textContent = "Compatible";
  } else {
    element.dataset.status = "clear";
    element.textContent = "No findings";
  }
}

function findingItem(finding, labels) {
  const item = listItem(finding.message);
  item.dataset.severity = finding.severity;
  const label = document.createElement("strong");
  label.textContent = findingLabels[finding.severity] ?? "Finding";
  if (finding.tier === CORE) label.append(" · Core");
  if (finding.tier === ADVANCED) label.append(" · Advanced");
  item.prepend(label);
  // Build-wide warnings can involve every product. Their full mapping is in Compatibility Details.
  if (finding.severity !== ERROR) return item;
  const names = [...finding.partIds].map((id) => labels.get(id)).filter(Boolean);
  if (names.length) {
    const affected = document.createElement("span");
    affected.textContent = names.join(" · ");
    item.append(affected);
  }
  return item;
}

function isAdditionalFinding({ tier, visibleByDefault, severity }) {
  if (tier !== ADVANCED || visibleByDefault !== false) return false;
  return severity === DISCLAIMER || severity === NOTE;
}

function renderFindings(findings, labels) {
  const conflicts = [];
  const alerts = [];
  const core = [];
  const advanced = [];
  let warnings = 0;
  for (const finding of findings) {
    const item = findingItem(finding, labels);
    if (finding.severity === ERROR) conflicts.push(item);
    else if (finding.tier === CORE) core.push(item);
    else if (isAdditionalFinding(finding)) {
      advanced.push(item);
      if (finding.severity === DISCLAIMER) warnings++;
    } else alerts.push(item);
  }
  $("check-reasons").replaceChildren(...conflicts, ...alerts);
  $("core-findings").replaceChildren(...core);
  $("advanced-findings").replaceChildren(...advanced);
  const notes = advanced.length - warnings;
  const counts = [];
  if (warnings) counts.push(`${warnings} warning${warnings === 1 ? "" : "s"}`);
  if (notes) counts.push(`${notes} note${notes === 1 ? "" : "s"}`);
  $("advanced-count").textContent = counts.join(" · ") || "0 more findings";
  $("advanced-empty").hidden = advanced.length > 0;
}

function renderCompatibility(response, products) {
  const { summary, inputPartIds } = response;
  const findings = groupFindings(response);
  const labels = new Map();
  for (const { partId, name } of products.values()) {
    const purchases = inputPartIds.filter((id) => id === partId).length;
    labels.set(partId, purchases > 1 ? `${name.trim()} × ${purchases}` : name);
  }
  const incomplete = summary.coverageStatus !== "complete";
  if (incomplete) {
    const categories = new Map([...$("part-category").options].map(({ value, text }) => [value, text]));
    const missing = (summary.missingCategories ?? []).map((id) => categories.get(id) ?? id);
    const coverage = $("check-coverage");
    coverage.textContent = "Some checks are incomplete.";
    if (missing.length) coverage.append(` Waiting for ${missing.join(", ")}.`);
    coverage.hidden = false;
  }
  showCheckStatus($("check-result"), findings, incomplete, summary.overallStatus);
  renderFindings(findings, labels);
  for (const [partId, label] of labels) {
    const related = findings.filter((finding) => finding.partIds.has(partId));
    const row = listItem(label);
    const status = document.createElement("span");
    showCheckStatus(status, related, incomplete);
    row.append(status);
    for (const { severity, message } of related) {
      const reason = document.createElement("p");
      reason.dataset.severity = severity;
      reason.textContent = `${findingLabels[severity] ?? "Finding"} · ${message}`;
      row.append(reason);
    }
    $("installed-parts").append(row);
  }
  $("compat-checks").hidden = false;
}

async function checkCompatibility(force = false) {
  const build = state.builds.find((pc) => pc.id === $("build").value);
  const unchecked = (build?.unmatchedParts ?? []).map((item) =>
    listItem(`${item.name} · ${item.sku} (placeholder, not checked)`)
  );
  const products = new Map();
  for (const { partId, name, category, placeholder } of build?.parts ?? []) {
    if (!compatibilityCategories.includes(category)) {
      if (placeholder) unchecked.push(listItem(`${name} (placeholder, not checked)`));
      continue;
    }
    const product = products.get(partId);
    if (product) product.count++;
    else products.set(partId, { partId, name, count: 1 });
  }
  $("unchecked-parts").replaceChildren(...unchecked);
  $("unchecked-parts").hidden = !unchecked.length;
  const installed = [...products.values()].map(({ partId, count }) => ({ partId, count }));
  const key = JSON.stringify([build?.id, installed]);
  if (!force && checkedSelection?.key === key) return;

  // Both command replies and onChange report accepted edits. Only the newest selection may publish a verdict.
  const selection = { key };
  checkedSelection = selection;
  const result = $("check-result");
  const reasons = $("check-reasons");
  reasons.replaceChildren();
  $("installed-parts").replaceChildren();
  $("check-coverage").hidden = true;
  $("compat-checks").hidden = true;
  result.dataset.status = "pending";
  $("check-retry").hidden = true;
  if (!installed.length) {
    result.textContent = "No PC components selected";
    return;
  }
  result.textContent = "Checking…";
  try {
    const response = await api("/api/compatibility", { installed });
    if (checkedSelection !== selection) return;
    if (response.status === "unresolved") {
      result.textContent = "Unable to check";
      for (const part of response.unresolved) {
        const product = products.get(response.inputPartIds[part.inputIndex]);
        reasons.append(listItem(`Could not identify ${product?.name ?? part.buildcoresId}.`));
      }
      return;
    }
    renderCompatibility(response, products);
  } catch (error) {
    if (checkedSelection !== selection) return;
    result.textContent = "Unable to check";
    reasons.append(listItem(errorMessage(error)));
    $("check-retry").hidden = false;
  }
}

async function connectSample(config, sample, iframe) {
  const admission = await api("/api/editor/open", { sample });
  const session = sdk.connectRenderEmbedCustomer({
    iframe,
    viewerOrigin: config.viewerOrigin,
    // A saved Setup loads the complete desk and attached PC before the first command can run.
    requestTimeoutMs: sample === SETUP ? 120_000 : undefined,
    getGrant: async () => (await api("/api/editor/renew", { editorSession: admission.editorSession })).token,
    onChange: (next) => {
      if (editor === session) update(next);
    },
    onError: () => {
      if (editor !== session) return;
      $("error").textContent = "The editor connection failed. Reload the page to reconnect.";
      $("error").hidden = false;
    }
  });
  // Connect before navigating. Each iframe retains its own grant, camera and edits between switches.
  iframe.src = admission.iframeUrl;
  try {
    const initial = await session.getState();
    if (sample === SETUP) {
      if (!initial.setup) throw new Error("The selected template is not a Setup.");
      if (initial.view.mode !== sdk.ViewerViewMode.SETUP) await session.setView({ mode: sdk.ViewerViewMode.SETUP });
    } else if (config.preset) {
      await session.pc.load(config.preset);
    }
    return session;
  } catch (error) {
    session.dispose();
    iframe.removeAttribute("src");
    throw error;
  }
}

function showSample(config, sample) {
  const setup = sample === SETUP;
  $("renderer").hidden = setup;
  $("setup-renderer").hidden = !setup;
  $("pc-sample").setAttribute("aria-pressed", String(!setup));
  $("setup-sample").setAttribute("aria-pressed", String(setup));
  document.title = $("title").textContent = setup ? "Setup Builder Sample" : config.title;
  $("subtitle").textContent = setup ? "Arrange desk gear, swap peripherals, and adjust the lighting." : pcSubtitle;
  $("tour").textContent = setup ? "Try blue lighting" : "Run feature demo";
}

async function openSample(config, sample) {
  if (sample === currentSample) return;
  setBusy(true);
  $("error").hidden = true;
  const previous = currentSample;
  try {
    if (state?.setup) await editor.flush();
    $("connection").textContent = "Opening viewer…";
    $("persistence-note").textContent = sample === SETUP ? "Loading the desk and its PC…" : "Loading the PC…";
    $("controls").hidden = true;
    $("compatibility").hidden = true;
    $("revision").hidden = true;
    showSample(config, sample);
    revealPreview();
    if (!samples.has(sample)) {
      const frame = sample === SETUP ? $("setup-renderer") : $("renderer");
      samples.set(sample, await connectSample(config, sample, frame));
    }
    const session = samples.get(sample);
    const next = await session.getState();
    editor = session;
    currentSample = sample;
    checkedSelection = undefined;
    descriptors = [];
    products = [];
    $("descriptor").replaceChildren();
    $("configuration").value = "";
    $("setup-catalog").replaceChildren();
    $("replacement-search").checked = false;
    $("compat-advanced").open = false;
    $("compat-details").open = false;
    $("activity").replaceChildren();
    update(next);
    $(next.setup ? "setup-parts" : "pc-parts").open = true;
    document.querySelector(".customizer").scrollTop = 0;
    if (next.setup) await search("setup");
    if (next.view.mode === sdk.ViewerViewMode.BUILD && next.builds.length) {
      await search("part");
      await refreshCooling();
    }
    await syncLighting();
    document.body.dataset.ready = "true";
  } catch (error) {
    if (previous && currentSample === previous) {
      showSample(config, previous);
      update(state);
    } else if (!currentSample) {
      $("connection").textContent = "Demo unavailable";
    }
    $("error").textContent = errorMessage(error);
    $("error").hidden = false;
  } finally {
    $("controls").hidden = false;
    $("revision").hidden = false;
    setBusy(false);
  }
}

async function start() {
  const response = await fetch("/api/config");
  if (!response.ok) throw new Error("The merchant demo configuration is unavailable");
  const config = await response.json();
  catalogQueries = config.catalogQueries;
  compatibilityCategories = config.compatibilityCategories;
  $("check-retry").addEventListener("click", () => void checkCompatibility(true));
  sdk = await import(`${config.viewerOrigin}/embed-assets/customer-sdk.js`);
  $("samples").hidden = !config.hasSetupSample;
  if (config.hasSetupSample) $("controls").prepend($("setup-parts"));
  $("pc-sample").addEventListener("click", () => void openSample(config, PC));
  $("setup-sample").addEventListener("click", () => void openSample(config, SETUP));

  $("part-category").addEventListener("change", () => {
    renderInstances();
    void act(() => search("part"));
  });
  $("build").addEventListener("change", () => {
    const buildId = selectedBuild().id;
    void act(async () => {
      await changeView({ mode: sdk.ViewerViewMode.BUILD, buildId });
    });
  });
  $("fan").addEventListener("change", renderSlots);
  $("descriptor").addEventListener("change", showDescriptor);
  $("brightness").addEventListener("input", () => {
    $("brightness-value").textContent = `${$("brightness").value}%`;
  });
  for (const id of ["replacement-search", "instance"]) {
    $(id).addEventListener("change", () => void act(() => search("part")));
  }
  on("search-parts", () => search("part"));
  on("search-setup", () => search("setup"));
  $("entity").addEventListener("change", renderEntityActions);
  $("setup-category").addEventListener("change", () => {
    $("setup-query").value = "";
    products = [];
    $("setup-catalog").replaceChildren();
    void act(() => search("setup"));
  });
  for (const action of ["add", "replace", "remove"]) on(`${action}-part`, () => changePart(action));
  for (const action of ["place", "move", "flip", "remove"]) on(`${action}-fan`, () => changeFan(action));
  on("apply-rgb", () => {
    const input = { color: $("rgb-color").value, brightness: Number($("brightness").value) };
    return call("rgb.set", input, () => editor.rgb.set(input));
  });
  on("apply-render", () => {
    const input = {
      engine: { modelSettings: { quality: $("quality").value } },
      environment: { showGrid: $("grid").checked, showBackground: $("background").checked }
    };
    return call("setRenderPreferences", input, () => editor.setRenderPreferences(input));
  });
  on("reset-camera", () => call("resetCamera", undefined, () => editor.resetCamera()));
  on("view-build", () => changeView({ mode: sdk.ViewerViewMode.BUILD, buildId: selectedBuild().id }));
  on("view-setup", () => changeView({ mode: sdk.ViewerViewMode.SETUP }));
  on("add-product", () => {
    const input = selectedProduct();
    return call("setup.addProduct", input, () => editor.setup.addProduct(input));
  });
  on("replace-product", () => {
    const input = { ...selectedProduct(), entityId: required("entity") };
    return call("setup.replaceProduct", input, () => editor.setup.replaceProduct(input));
  });
  for (const action of ["copy", "remove"])
    on(`${action}-product`, () => {
      const entityId = required("entity");
      return call(`setup.${action}`, { entityId }, () => editor.setup[action](entityId));
    });
  on("toggle-product", () => {
    const entity = state.setup.entities.find((entry) => entry.entityId === required("entity"));
    const input = { entityId: entity.entityId, enabled: !entity.enabled };
    return call("setup.setVisibility", input, () => editor.setup.setVisibility(input));
  });
  on("position-product", async () => {
    const target = entityTarget();
    const available = await editor.configuration.discover(target);
    const descriptor = available.find(
      (entry) => entry.id === sdk.ViewerConfigurationId.SETUP_TRANSFORM && entry.editable
    );
    if (!descriptor) throw new Error("Select an unattached setup item in Setup view to position it");
    const positionMm = Object.fromEntries(
      ["x", "y", "z"].map((axis) => [axis, Number($("position-" + axis).value) * 1000])
    );
    const input = {
      target,
      descriptorId: descriptor.id,
      value: { ...descriptor.value, positionMm }
    };
    await call("configuration.edit", input, () => editor.configuration.edit(input));
  });
  on("discover", discover);
  on("apply-configuration", () => {
    const descriptor = descriptors.find((entry) => entry.id === required("descriptor"));
    const input = {
      target: descriptor.target,
      descriptorId: descriptor.id,
      value: JSON.parse($("configuration").value)
    };
    return call("configuration.edit", input, () => editor.configuration.edit(input));
  });
  on("tour", async () => {
    if (currentSample !== SETUP) return runDemo();
    if (state.view.mode !== sdk.ViewerViewMode.SETUP) await changeView({ mode: sdk.ViewerViewMode.SETUP });
    const lighting = { color: "#185bff", brightness: 65 };
    await call("rgb.set", lighting, () => editor.rgb.set(lighting));
  });
  window.addEventListener("pagehide", () => {
    for (const session of samples.values()) session.dispose();
  });
  await openSample(config, PC);
}

void start().catch((error) => {
  $("connection").textContent = "Demo unavailable";
  $("error").textContent =
    `${errorMessage(error)}. Check the server configuration, registered origin and Render API deployment, then reload.`;
  $("error").hidden = false;
});
