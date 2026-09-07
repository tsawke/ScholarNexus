import { demoPackage, clusters as demoClusters } from "./demo-data.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const clone = (value) => JSON.parse(JSON.stringify(value));

const defaultSettings = {
  dataMode: "demo",
  traversal: "balanced",
  depth: 3,
  budget: 250,
  summaryStrategy: "layered",
  sizeMetric: "influence",
  evidenceBadges: true,
  stableLayout: true,
  theme: "dark"
};

const savedSettings = (() => {
  try { return JSON.parse(localStorage.getItem("scholarnexus.settings") || "{}"); }
  catch { return {}; }
})();

const state = {
  graph: clone(demoPackage),
  settings: { ...defaultSettings, ...savedSettings },
  selectedId: "vaswani2017",
  hoveredId: null,
  layout: "radial",
  showCitation: true,
  showSemantic: true,
  query: "",
  zoom: 1,
  panX: 0,
  panY: 0,
  positions: new Map(),
  dragging: false,
  pointerStart: null
};

const elements = {
  canvas: $("#graph-canvas"), viewport: $("#graph-viewport"), rings: $("#depth-rings"),
  edges: $("#graph-edges"), nodes: $("#graph-nodes"), hover: $("#hover-card"),
  details: $("#details-panel"), detailsContent: $("#details-content"),
  settings: $("#settings-drawer"), settingsBackdrop: $("#settings-backdrop"),
  newMapModal: $("#new-map-modal"), toastRegion: $("#toast-region")
};

function svgElement(tag, attributes = {}) {
  const element = document.createElementNS(SVG_NS, tag);
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, String(value)));
  return element;
}

function getCluster(node) {
  return state.graph.clusters?.find((item) => item.id === node.cluster) ||
    demoClusters.find((item) => item.id === node.cluster) ||
    { id: node.cluster || "other", label: node.cluster || "Other", color: node.color || "#718095" };
}

function nodeMetric(node) {
  const metric = state.settings.sizeMetric;
  return Number(node.metrics?.[metric] ?? node.metrics?.influence ?? 50);
}

function nodeRadius(node) {
  if (node.id === state.graph.manifest?.seedIds?.[0]) return 20;
  return 6.5 + Math.pow(clamp(nodeMetric(node), 0, 100) / 100, 1.45) * 9;
}

function shortTitle(title, max = 31) {
  if (!title) return "Untitled work";
  return title.length <= max ? title : `${title.slice(0, max - 1).trim()}…`;
}

function visibleNodes() {
  const maxDepth = Number(state.settings.depth);
  const query = state.query.trim().toLowerCase();
  return state.graph.nodes.filter((node) => Math.abs(Number(node.depth || 0)) <= maxDepth).map((node) => ({
    ...node,
    matches: !query || `${node.title} ${node.authors} ${node.venue} ${node.cluster}`.toLowerCase().includes(query)
  }));
}

function radialPositions(nodes) {
  const result = new Map();
  const center = { x: 470, y: 370 };
  const seedId = state.graph.manifest?.seedIds?.[0];
  result.set(seedId, center);

  const predecessors = nodes.filter((node) => Number(node.depth) < 0);
  const predecessorLayers = new Map();
  predecessors.forEach((node) => {
    const layer = Math.abs(Number(node.depth));
    if (!predecessorLayers.has(layer)) predecessorLayers.set(layer, []);
    predecessorLayers.get(layer).push(node);
  });
  [...predecessorLayers.entries()].sort(([a], [b]) => a - b).forEach(([layer, layerNodes]) => {
    layerNodes.sort((a, b) => a.cluster.localeCompare(b.cluster) || a.year - b.year);
    const baseRadius = 165 + Math.min(layer, 5) * 92;
    let offset = 0;
    let band = 0;
    while (offset < layerNodes.length) {
      const radius = baseRadius + band * 38;
      const halfSpan = Math.asin(Math.min(.78, 300 / radius));
      const capacity = Math.max(10, Math.floor((radius * halfSpan * 2) / 30));
      const bandNodes = layerNodes.slice(offset, offset + capacity);
      bandNodes.forEach((node, index) => {
        const ratio = bandNodes.length === 1 ? .5 : index / (bandNodes.length - 1);
        const angle = Math.PI - halfSpan + ratio * halfSpan * 2;
        result.set(node.id, { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius });
      });
      offset += capacity;
      band += 1;
    }
  });

  const descendants = nodes.filter((node) => Number(node.depth) > 0);
  const preferredClusterOrder = ["position", "efficiency", "vision", "alignment", "synthesis", "pretraining", "foundations", "core"];
  const grouped = new Map();
  descendants.forEach((node) => {
    if (!grouped.has(node.cluster)) grouped.set(node.cluster, []);
    grouped.get(node.cluster).push(node);
  });
  const clusterOrder = [
    ...preferredClusterOrder.filter((clusterId) => grouped.has(clusterId)),
    ...[...grouped.keys()].filter((clusterId) => !preferredClusterOrder.includes(clusterId)).sort()
  ];
  clusterOrder.forEach((clusterId, clusterIndex) => {
    const group = grouped.get(clusterId) || [];
    const baseAngle = clusterOrder.length === 1 ? 0 : -1.2 + (clusterIndex / (clusterOrder.length - 1)) * 2.4;
    group.sort((a, b) => a.year - b.year || b.metrics.influence - a.metrics.influence).forEach((node, index) => {
      const depth = clamp(Number(node.depth), 1, 5);
      const ring = Math.floor(index / 14);
      const ringIndex = index % 14;
      const ringCount = Math.min(14, group.length - ring * 14);
      const radius = 165 + depth * 92 + ring * 38;
      const spread = ringCount === 1 ? 0 : (ringIndex / (ringCount - 1) - .5) * Math.min(.7, ringCount * .07);
      const angle = baseAngle + spread;
      result.set(node.id, { x: center.x + Math.cos(angle) * radius, y: center.y + Math.sin(angle) * radius });
    });
  });
  nodes.filter((node) => !result.has(node.id)).forEach((node, index) => result.set(node.id, { x: center.x + 230 + index * 8, y: center.y + index * 12 }));
  return result;
}

function timelinePositions(nodes) {
  const result = new Map();
  const years = nodes.map((node) => Number(node.year || 2017));
  const minYear = Math.min(...years), maxYear = Math.max(...years);
  const clusterIds = [...new Set(nodes.map((node) => node.cluster))];
  const clusterCounts = new Map();
  nodes.slice().sort((a, b) => a.year - b.year).forEach((node) => {
    const index = clusterCounts.get(node.cluster) || 0;
    clusterCounts.set(node.cluster, index + 1);
    const clusterIndex = clusterIds.indexOf(node.cluster);
    const x = 95 + ((Number(node.year) - minYear) / Math.max(maxYear - minYear, 1)) * 890 + (index % 2) * 15;
    const y = 90 + clusterIndex * (570 / Math.max(clusterIds.length - 1, 1)) + (index % 3 - 1) * 15;
    result.set(node.id, { x, y });
  });
  return result;
}

function clusterPositions(nodes) {
  const centers = {
    foundations: [205, 340], core: [445, 340], pretraining: [690, 205], efficiency: [730, 490],
    vision: [960, 170], position: [430, 115], alignment: [1000, 410], synthesis: [965, 620]
  };
  const result = new Map();
  const counts = new Map();
  const clusterIds = [...new Set(nodes.map((node) => node.cluster))];
  const unknownClusters = clusterIds.filter((clusterId) => !centers[clusterId]);
  unknownClusters.forEach((clusterId, index) => {
    const angle = unknownClusters.length === 1 ? 0 : -Math.PI / 2 + index * (Math.PI * 2 / unknownClusters.length);
    centers[clusterId] = [570 + Math.cos(angle) * 330, 360 + Math.sin(angle) * 235];
  });
  nodes.forEach((node) => {
    const index = counts.get(node.cluster) || 0;
    counts.set(node.cluster, index + 1);
    const [cx, cy] = centers[node.cluster] || [570, 360];
    const angle = index * 2.39996;
    const radius = index === 0 ? 0 : 30 + Math.sqrt(index) * 30;
    result.set(node.id, { x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius });
  });
  return result;
}

function computePositions(nodes) {
  if (state.layout === "timeline") return timelinePositions(nodes);
  if (state.layout === "clusters") return clusterPositions(nodes);
  return radialPositions(nodes);
}

function updateViewport() {
  elements.viewport.setAttribute("transform", `translate(${state.panX} ${state.panY}) scale(${state.zoom})`);
  $("#zoom-label").textContent = `${Math.round(state.zoom * 100)}%`;
}

function renderRings() {
  elements.rings.replaceChildren();
  if (state.layout !== "radial") return;
  const center = state.positions.get(state.graph.manifest?.seedIds?.[0]) || { x: 470, y: 370 };
  const ringCount = clamp(Number(state.settings.depth) || 1, 1, 5);
  Array.from({ length: ringCount }, (_, index) => 165 + (index + 1) * 92).forEach((radius, index) => {
    elements.rings.append(svgElement("circle", { class: "depth-ring", cx: center.x, cy: center.y, r: radius }));
    const label = svgElement("text", { class: "ring-label", x: center.x + radius - 58, y: center.y - 8 });
    label.textContent = `Depth ${index + 1}`;
    elements.rings.append(label);
  });
}

function edgePath(source, target, type) {
  const mx = (source.x + target.x) / 2;
  const my = (source.y + target.y) / 2;
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const length = Math.max(Math.hypot(dx, dy), 1);
  const curve = type === "semantic" ? 18 : Math.min(22, length * .045);
  const cx = mx - (dy / length) * curve;
  const cy = my + (dx / length) * curve;
  return `M ${source.x} ${source.y} Q ${cx} ${cy} ${target.x} ${target.y}`;
}

function renderEdges(nodeById) {
  elements.edges.replaceChildren();
  const selectedId = state.selectedId;
  state.graph.edges.forEach((edge) => {
    if (edge.type === "citation" && !state.showCitation) return;
    if (edge.type === "semantic" && !state.showSemantic) return;
    const source = state.positions.get(edge.source);
    const target = state.positions.get(edge.target);
    if (!source || !target || !nodeById.has(edge.source) || !nodeById.has(edge.target)) return;
    const connected = !selectedId || edge.source === selectedId || edge.target === selectedId;
    const path = svgElement("path", {
      class: `graph-edge ${edge.type} ${connected && selectedId ? "highlighted" : ""} ${selectedId && !connected ? "dimmed" : ""}`,
      d: edgePath(source, target, edge.type),
      "data-edge-id": edge.id,
      "aria-label": `${edge.type}: ${edge.source} to ${edge.target}`
    });
    if (edge.type === "citation" && connected && selectedId) path.setAttribute("marker-end", "url(#arrow-citation)");
    path.addEventListener("mouseenter", () => highlightEdge(edge));
    path.addEventListener("mouseleave", () => renderGraph(false));
    elements.edges.append(path);
  });
}

function renderNodes(nodes, nodeById) {
  elements.nodes.replaceChildren();
  const seedId = state.graph.manifest?.seedIds?.[0];
  const selectedId = state.selectedId;
  const neighbourIds = new Set([selectedId]);
  if (selectedId) state.graph.edges.forEach((edge) => {
    if (edge.source === selectedId) neighbourIds.add(edge.target);
    if (edge.target === selectedId) neighbourIds.add(edge.source);
  });

  nodes.forEach((node) => {
    const position = state.positions.get(node.id);
    if (!position) return;
    const cluster = getCluster(node);
    const radius = nodeRadius(node);
    const dimmedBySelection = selectedId && !neighbourIds.has(node.id);
    const dimmedBySearch = state.query && !node.matches;
    const group = svgElement("g", {
      class: `node-group ${node.id === seedId ? "seed" : ""} ${node.id === selectedId ? "selected" : ""} ${dimmedBySelection || dimmedBySearch ? "dimmed" : ""}`,
      transform: `translate(${position.x} ${position.y})`,
      tabindex: "0",
      role: "button",
      "aria-label": `${node.title}, ${node.year}`,
      "data-node-id": node.id,
      style: `--node-color:${cluster.color}`
    });
    group.append(svgElement("circle", { class: "node-halo", r: radius + (node.id === seedId ? 14 : 6) }));
    group.append(svgElement("circle", { class: "node-core", r: radius }));
    group.append(svgElement("circle", { class: "node-hit", r: Math.max(radius + 7, 15) }));
    if (state.settings.evidenceBadges && node.id !== seedId) {
      group.append(svgElement("circle", { class: "evidence-badge-svg", cx: radius * .76, cy: -radius * .76, r: 5 }));
      const evidenceText = svgElement("text", { class: "evidence-letter", x: radius * .76, y: -radius * .76 + 1.8 });
      evidenceText.textContent = node.evidence || "C";
      group.append(evidenceText);
    }

    const showLabel = node.id === seedId || node.id === selectedId || node.metrics?.influence >= 94 || state.zoom >= 1.35;
    if (showLabel) {
      const label = svgElement("text", { class: "node-label", x: radius + 7, y: -2 });
      label.textContent = shortTitle(node.title, node.id === seedId ? 37 : 28);
      group.append(label);
      const year = svgElement("text", { class: "node-year", x: radius + 7, y: 10 });
      year.textContent = `${node.year} · ${node.venue || "Unknown venue"}`;
      group.append(year);
    }

    group.addEventListener("mouseenter", (event) => showHover(node, event));
    group.addEventListener("mousemove", positionHover);
    group.addEventListener("mouseleave", hideHover);
    group.addEventListener("click", (event) => { event.stopPropagation(); selectNode(node.id); });
    group.addEventListener("dblclick", (event) => { event.stopPropagation(); focusNode(node.id); });
    group.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectNode(node.id); }
    });
    elements.nodes.append(group);
  });
}

function updateMetrics(nodes) {
  const visibleIds = new Set(nodes.map((node) => node.id));
  const edges = state.graph.edges.filter((edge) => visibleIds.has(edge.source) && visibleIds.has(edge.target) && ((edge.type === "citation" && state.showCitation) || (edge.type === "semantic" && state.showSemantic)));
  const manifest = state.graph.manifest || {};
  const seed = state.graph.nodes.find((node) => node.id === manifest.seedIds?.[0]) || state.graph.nodes[0];
  const provider = String(manifest.provider || "").toLowerCase();
  $("#metric-papers").textContent = state.graph.nodes.length;
  $("#metric-visible").textContent = `${nodes.length} visible`;
  $("#metric-edges").textContent = edges.length;
  $("#metric-depth").textContent = state.settings.depth;
  $("#side-node-count").textContent = state.graph.nodes.length;
  $("#semantic-count").textContent = `${edges.filter((edge) => edge.type === "semantic").length} semantic`;
  $("#map-title").textContent = seed?.title || manifest.title || "Untitled research map";
  $("#breadcrumb-title").textContent = manifest.title || seed?.title || "Research map";
  $("#side-project-title").textContent = manifest.title || seed?.title || "Research map";
  $("#traversal-label").textContent = `${state.settings.traversal} crawl`;
  if (provider.includes("openalex")) {
    $("#metric-coverage").textContent = "LIVE";
    $("#coverage-label").textContent = `${manifest.coverage?.layersCompleted ?? 0} layers fetched`;
    $("#map-description").textContent = "Backward citation crawl built from live OpenAlex metadata.";
  } else if (provider.includes("prompt")) {
    $("#metric-coverage").textContent = "PKG";
    $("#coverage-label").textContent = "user supplied";
    $("#map-description").textContent = "Validated Graph Package with explicit provenance and relation types.";
  } else {
    $("#metric-coverage").textContent = `${manifest.coverage?.resolved ?? 94}%`;
    $("#coverage-label").textContent = "↑ verified";
    $("#map-description").textContent = "Tracing foundations, scaling paths, efficient adaptation and multimodal descendants.";
  }
}

function renderGraph(recompute = true) {
  const nodes = visibleNodes();
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  if (recompute || !state.positions.size) state.positions = computePositions(nodes);
  renderRings();
  renderEdges(nodeById);
  renderNodes(nodes, nodeById);
  updateMetrics(nodes);
  updateViewport();
}

function showHover(node, event) {
  state.hoveredId = node.id;
  const cluster = getCluster(node);
  elements.hover.innerHTML = `
    <div class="hover-top"><h3>${escapeHtml(node.title)}</h3><span class="evidence-pill">${node.evidence === "B" ? "Abstract-based" : "Metadata"}</span></div>
    <div class="hover-meta">${escapeHtml(node.authors)} · ${node.year} · ${escapeHtml(node.venue || "Unknown venue")}</div>
    <p class="hover-summary">${escapeHtml(node.summary || "No summary available.")}</p>
    <div class="hover-relation"><strong>${escapeHtml(node.relationToSeed || "Connected work")}</strong> · Influence ${node.metrics?.influence ?? "—"} · Relevance ${node.metrics?.relevance ?? "—"}</div>`;
  elements.hover.hidden = false;
  positionHover(event);
}

function positionHover(event) {
  const pad = 18;
  const width = 306;
  const x = Math.min(event.clientX + 16, window.innerWidth - width - pad);
  const y = Math.min(event.clientY + 16, window.innerHeight - 210);
  elements.hover.style.left = `${Math.max(pad, x)}px`;
  elements.hover.style.top = `${Math.max(pad, y)}px`;
}

function hideHover() {
  state.hoveredId = null;
  elements.hover.hidden = true;
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}

function selectNode(id) {
  state.selectedId = id;
  elements.details.classList.add("open");
  renderDetails();
  renderGraph(false);
}

function renderDetails() {
  const node = state.graph.nodes.find((item) => item.id === state.selectedId) || state.graph.nodes[0];
  if (!node) return;
  const cluster = getCluster(node);
  const metrics = node.metrics || {};
  const findings = (node.findings || [node.summary]).map((finding) => `<li>${escapeHtml(finding)}</li>`).join("");
  elements.detailsContent.innerHTML = `
    <div class="detail-hero" style="--node-color:${cluster.color}">
      <div class="detail-kicker"><i></i>${escapeHtml(cluster.label)} · Evidence ${escapeHtml(node.evidence || "C")}</div>
      <h2>${escapeHtml(node.title)}</h2>
      <div class="detail-authors">${escapeHtml(node.authors || "Unknown authors")}</div>
      <div class="detail-venue"><span>${node.year || "—"}</span><span>${escapeHtml(node.venue || "Unknown venue")}</span><span>${escapeHtml(node.type || "paper")}</span></div>
      <p class="detail-relation"><strong>Why here:</strong> ${escapeHtml(node.relationToSeed || "Connected to the current research map.")}</p>
      <div class="score-grid">
        <div class="score-cell"><strong>${metrics.influence ?? "—"}</strong><span>Influence</span></div>
        <div class="score-cell"><strong>${metrics.relevance ?? "—"}</strong><span>Relevance</span></div>
        <div class="score-cell"><strong>${metrics.centrality ?? "—"}</strong><span>Centrality</span></div>
        <div class="score-cell"><strong>${metrics.priority ?? "—"}</strong><span>Priority</span></div>
      </div>
    </div>
    <div class="detail-tabs"><button class="active" type="button">Overview</button><button type="button">Evidence</button><button type="button">Relations</button><button type="button">Notes</button></div>
    <div class="detail-body">
      <section class="detail-section"><h3>One-line summary</h3><p>${escapeHtml(node.summary || "No content summary is available for this record.")}</p></section>
      <section class="detail-section"><h3>Method signal</h3><p>${escapeHtml(node.method || node.summary || "Not available")}</p></section>
      <section class="detail-section"><h3>Key findings</h3><ul class="finding-list">${findings}</ul></section>
      <section class="detail-section"><h3>Evidence & limits</h3><p>${escapeHtml(node.limitations || "Evidence availability is unknown.")}</p></section>
      <div class="detail-actions"><button type="button" data-detail-action="queue">＋ Reading queue</button><button type="button" data-detail-action="expand">Expand branch ↗</button></div>
    </div>`;
  elements.detailsContent.querySelector('[data-detail-action="queue"]')?.addEventListener("click", () => queuePaper(node));
  elements.detailsContent.querySelector('[data-detail-action="expand"]')?.addEventListener("click", () => focusNode(node.id));
  elements.detailsContent.querySelectorAll(".detail-tabs button").forEach((button) => button.addEventListener("click", () => showDetailTab(node, button.textContent.trim().toLowerCase(), button)));
}

function showDetailTab(node, tab, button) {
  elements.detailsContent.querySelectorAll(".detail-tabs button").forEach((item) => item.classList.toggle("active", item === button));
  const body = elements.detailsContent.querySelector(".detail-body");
  if (!body) return;
  if (tab === "overview") { renderDetails(); return; }
  if (tab === "evidence") {
    body.innerHTML = `
      <section class="detail-section"><h3>Summary basis</h3><p><strong>Evidence ${escapeHtml(node.evidence || "C")}</strong> · ${node.evidence === "B" ? "Curated abstract-level evidence" : "Metadata-level evidence"}</p></section>
      <section class="detail-section"><h3>Provenance</h3><p>${escapeHtml(state.graph.manifest?.provider || "Imported Graph Package")} · retrieved ${escapeHtml(state.graph.manifest?.generatedAt?.slice(0, 10) || "unknown date")}</p></section>
      <section class="detail-section"><h3>Trust boundary</h3><p>This prototype never treats the language model as the source of a citation edge. Production summaries must link claims to an abstract or full-text location.</p></section>`;
  } else if (tab === "relations") {
    const relations = state.graph.edges.filter((edge) => edge.source === node.id || edge.target === node.id).slice(0, 12).map((edge) => {
      const otherId = edge.source === node.id ? edge.target : edge.source;
      const other = state.graph.nodes.find((item) => item.id === otherId);
      return `<li><strong>${escapeHtml(edge.type)}</strong> · ${escapeHtml(edge.intent || "linked")}<br>${escapeHtml(other?.title || otherId)}</li>`;
    }).join("");
    body.innerHTML = `<section class="detail-section"><h3>Connected works</h3><ul class="finding-list">${relations || "<li>No visible relations.</li>"}</ul></section>`;
  } else {
    const savedNote = localStorage.getItem(`scholarnexus.note.${node.id}`) || "";
    body.innerHTML = `<section class="detail-section"><h3>Private research note</h3><textarea id="paper-note" style="width:100%;min-height:180px;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--surface-2);color:var(--text);resize:vertical" placeholder="Capture why this paper matters…">${escapeHtml(savedNote)}</textarea><div class="detail-actions"><button id="save-note" type="button">Save locally</button></div></section>`;
    body.querySelector("#save-note")?.addEventListener("click", () => {
      localStorage.setItem(`scholarnexus.note.${node.id}`, body.querySelector("#paper-note").value);
      toast("Note saved", "Stored in this browser only.");
    });
  }
}

function highlightEdge(edge) {
  const keep = new Set([edge.source, edge.target]);
  $$(".node-group").forEach((node) => node.classList.toggle("dimmed", !keep.has(node.dataset.nodeId)));
  $$(".graph-edge").forEach((path) => path.classList.toggle("dimmed", path.dataset.edgeId !== edge.id));
}

function focusNode(id) {
  const position = state.positions.get(id);
  if (!position) return;
  state.selectedId = id;
  state.zoom = 1.42;
  state.panX = 600 - position.x * state.zoom;
  state.panY = 380 - position.y * state.zoom;
  renderDetails();
  renderGraph(false);
  toast("Local focus", "The selected paper is now the centre of this view. No API budget was used.");
}

function queuePaper(node) {
  node.readingStatus = node.readingStatus === "queued" ? "unread" : "queued";
  const count = state.graph.nodes.filter((item) => item.readingStatus === "queued").length;
  $("#queue-count").textContent = count;
  toast(node.readingStatus === "queued" ? "Added to reading queue" : "Removed from queue", shortTitle(node.title, 56));
}

function toast(title, message, type = "") {
  const item = document.createElement("div");
  item.className = `toast ${type}`;
  item.innerHTML = `<strong>${escapeHtml(title)}</strong><br>${escapeHtml(message)}`;
  elements.toastRegion.append(item);
  setTimeout(() => item.remove(), 3300);
}

function fitGraph() {
  const positions = [...state.positions.values()];
  if (!positions.length) {
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    updateViewport();
    return;
  }
  const xs = positions.map((position) => position.x);
  const ys = positions.map((position) => position.y);
  const minX = Math.min(...xs) - 42;
  const maxX = Math.max(...xs) + 90;
  const minY = Math.min(...ys) - 48;
  const maxY = Math.max(...ys) + 48;
  const boundsWidth = Math.max(maxX - minX, 1);
  const boundsHeight = Math.max(maxY - minY, 1);
  const left = 35;
  const top = 50;
  const right = elements.details.classList.contains("open") ? 820 : 1160;
  const bottom = 710;
  const availableWidth = right - left;
  const availableHeight = bottom - top;
  state.zoom = clamp(Math.min(availableWidth / boundsWidth, availableHeight / boundsHeight), .35, 1.15);
  state.panX = left + (availableWidth - boundsWidth * state.zoom) / 2 - minX * state.zoom;
  state.panY = top + (availableHeight - boundsHeight * state.zoom) / 2 - minY * state.zoom;
  updateViewport();
}

function setZoom(value) {
  state.zoom = clamp(value, .35, 2.4);
  updateViewport();
  renderGraph(false);
}

function openSettings() {
  syncSettingsUI();
  elements.settingsBackdrop.hidden = false;
  elements.settings.setAttribute("aria-hidden", "false");
  requestAnimationFrame(() => elements.settings.classList.add("open"));
}

function closeSettings() {
  elements.settings.classList.remove("open");
  elements.settings.setAttribute("aria-hidden", "true");
  setTimeout(() => { elements.settingsBackdrop.hidden = true; }, 240);
}

function syncSettingsUI() {
  $$(".mode-card").forEach((card) => {
    const active = card.dataset.mode === state.settings.dataMode;
    card.classList.toggle("active", active);
    card.querySelector("i").textContent = active ? "✓" : "";
  });
  $("#paste-mode-panel").hidden = state.settings.dataMode !== "paste";
  $("#openalex-mode-panel").hidden = state.settings.dataMode !== "openalex";
  $$("#traversal-control button").forEach((button) => button.classList.toggle("active", button.dataset.traversal === state.settings.traversal));
  $("#traversal-value").textContent = state.settings.traversal[0].toUpperCase() + state.settings.traversal.slice(1);
  $("#depth-range").value = state.settings.depth;
  $("#depth-value").textContent = state.settings.depth;
  $("#budget-range").value = state.settings.budget;
  $("#budget-value").textContent = state.settings.budget;
  $("#summary-strategy").value = state.settings.summaryStrategy;
  $("#size-metric").value = state.settings.sizeMetric;
  $("#evidence-toggle").checked = state.settings.evidenceBadges;
  $("#stable-toggle").checked = state.settings.stableLayout;
  $$("#theme-options button").forEach((button) => button.classList.toggle("active", button.dataset.theme === state.settings.theme));
}

function applySettings() {
  state.settings.depth = Number($("#depth-range").value);
  state.settings.budget = Number($("#budget-range").value);
  state.settings.summaryStrategy = $("#summary-strategy").value;
  state.settings.sizeMetric = $("#size-metric").value;
  state.settings.evidenceBadges = $("#evidence-toggle").checked;
  state.settings.stableLayout = $("#stable-toggle").checked;
  localStorage.setItem("scholarnexus.settings", JSON.stringify(state.settings));
  document.documentElement.dataset.theme = state.settings.theme;
  $("#source-mode-label").textContent = ({ demo: "Curated demo", paste: "Prompt / Paste", openalex: "OpenAlex live" })[state.settings.dataMode];
  renderGraph(true);
  closeSettings();
  toast("Settings applied", `${state.settings.traversal} traversal · depth ${state.settings.depth} · ${state.settings.sizeMetric} lens`);
}

function setDataMode(mode) {
  state.settings.dataMode = mode;
  syncSettingsUI();
}

function normaliseImportedPackage(input) {
  const rawNodes = input.nodes || input.graph?.nodes;
  const rawEdges = input.edges || input.graph?.edges;
  if (!Array.isArray(rawNodes) || !rawNodes.length) throw new Error("Graph Package requires a non-empty nodes array.");
  if (!Array.isArray(rawEdges)) throw new Error("Graph Package requires an edges array.");
  const nodes = rawNodes.map((node, index) => {
    if (!node.id || !(node.title || node.label || node.paper?.title)) throw new Error(`Node ${index + 1} needs id and title.`);
    const title = node.title || node.label || node.paper.title;
    const influence = Number(node.metrics?.influence?.normalized ?? node.metrics?.influence ?? node.scores?.importance ?? 55);
    const relevance = Number(node.metrics?.relevance?.normalized ?? node.metrics?.relevance ?? node.scores?.relevance ?? 60);
    return {
      id: String(node.id), title, authors: node.authors || node.paper?.authors?.map((author) => author.name || author.label).join(" · ") || "Unknown authors",
      year: Number(node.year || node.paper?.year || 2020), venue: node.venue || node.paper?.venue || "Imported record",
      cluster: node.cluster || node.topics?.[0] || "other", depth: Number(node.depth ?? (index === 0 ? 0 : 1)),
      summary: node.summary || node.summaries?.oneLiner || "No content summary provided.",
      evidence: node.evidence || (node.summaries?.basis?.startsWith("full") ? "A" : node.summaries?.basis === "abstract" ? "B" : "C"),
      metrics: { influence, relevance, centrality: Number(node.metrics?.centrality ?? 50), velocity: Number(node.metrics?.velocity ?? 20), priority: Number(node.metrics?.priority ?? Math.round((influence + relevance) / 2)) },
      relationToSeed: node.relationToSeed || node.summaries?.relationToSeed || "Imported relationship",
      type: node.type || node.entityType || "paper", readingStatus: "unread", findings: node.findings || node.summaries?.findings || []
    };
  });
  const nodeIds = new Set(nodes.map((node) => node.id));
  const edges = rawEdges.map((edge, index) => {
    if (!nodeIds.has(String(edge.source)) || !nodeIds.has(String(edge.target))) throw new Error(`Edge ${index + 1} points to an unknown node.`);
    return { id: edge.id || `imported-${index}`, source: String(edge.source), target: String(edge.target), type: edge.type || edge.relation || "citation", intent: edge.intent || "linked", confidence: Number(edge.confidence ?? .7), provenance: edge.provenance || "imported package" };
  });
  const clusterIds = [...new Set(nodes.map((node) => node.cluster))];
  const palette = ["#8574c9", "#5f86c8", "#4faaa4", "#bc728e", "#bd8b51", "#718095"];
  return {
    schemaVersion: input.schemaVersion || "1.0.0",
    manifest: { id: input.manifest?.id || "imported-map", title: input.manifest?.title || "Imported research map", seedIds: input.manifest?.seedIds || [nodes[0].id], generatedAt: input.manifest?.generatedAt || new Date().toISOString(), provider: "prompt-paste", traversal: input.manifest?.traversal || { depth: 3 } },
    clusters: clusterIds.map((id, index) => ({ id, label: String(id), color: palette[index % palette.length] })), nodes, edges
  };
}

function loadPastedGraph() {
  try {
    const parsed = JSON.parse($("#graph-json").value);
    state.graph = normaliseImportedPackage(parsed);
    state.selectedId = state.graph.manifest.seedIds[0];
    state.settings.dataMode = "paste";
    state.positions.clear();
    renderDetails();
    renderGraph(true);
    applySettings();
    toast("Graph Package loaded", `${state.graph.nodes.length} nodes · ${state.graph.edges.length} relations`);
  } catch (error) {
    toast("Graph validation failed", error.message, "error");
  }
}

function reconstructAbstract(index) {
  if (!index || typeof index !== "object") return "";
  const words = [];
  Object.entries(index).forEach(([word, positions]) => positions.forEach((position) => { words[position] = word; }));
  return words.filter(Boolean).join(" ");
}

function openAlexNode(work, depth = 1, isSeed = false) {
  const abstract = reconstructAbstract(work.abstract_inverted_index);
  const citationCount = Number(work.cited_by_count || 0);
  const influence = clamp(Math.round(Math.log10(citationCount + 1) * 24), 12, 100);
  const topic = work.primary_topic?.display_name || work.topics?.[0]?.display_name || "Other";
  return {
    id: String(work.id || work.doi || work.title), title: work.title || work.display_name || "Untitled work",
    authors: (work.authorships || []).slice(0, 4).map((item) => item.author?.display_name).filter(Boolean).join(" · ") || "Unknown authors",
    year: Number(work.publication_year || 2020), venue: work.primary_location?.source?.display_name || "Unknown venue",
    cluster: topic, depth: isSeed ? 0 : depth, summary: abstract ? `${abstract.slice(0, 330)}${abstract.length > 330 ? "…" : ""}` : "No abstract is available from OpenAlex.",
    evidence: abstract ? "B" : "C", type: work.type || "paper", relationToSeed: isSeed ? "Seed paper" : "Referenced by the seed or a discovered work",
    metrics: { influence, relevance: isSeed ? 100 : 72, centrality: isSeed ? 100 : 48, velocity: 20, priority: isSeed ? 100 : Math.round((influence + 72) / 2) },
    readingStatus: "unread", findings: abstract ? ["Abstract available from OpenAlex metadata."] : [], limitations: abstract ? "Abstract-based preview; verify against the full paper." : "Metadata only; no content summary was generated.",
    identifiers: { openAlex: work.id, doi: work.doi }, referencedWorks: work.referenced_works || []
  };
}

function normaliseOpenAlexIdentifier(value) {
  const input = value.trim();
  const workId = input.match(/(?:openalex\.org\/)?(W\d+)/i);
  if (workId) return workId[1].toUpperCase();
  const doi = input.match(/(?:doi\.org\/|doi:)?(10\.\d{4,9}\/[^\s?#]+)/i);
  if (doi) return `doi:${doi[1]}`;
  return null;
}

async function fetchOpenAlexJson(url, context) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch(url);
    if (response.ok) return response.json();
    if ([429, 500, 502, 503, 504].includes(response.status) && attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 450 * (2 ** attempt)));
      continue;
    }
    let detail = "";
    try {
      const payload = await response.json();
      detail = payload.message || payload.error || "";
    } catch {}
    throw new Error(`${context} failed with ${response.status}${detail ? `: ${detail}` : ""}.`);
  }
  throw new Error(`${context} failed after retries.`);
}

async function resolveOpenAlexSeed(query, key) {
  const identifier = normaliseOpenAlexIdentifier(query);
  if (identifier) {
    const url = new URL(`https://api.openalex.org/works/${encodeURIComponent(identifier)}`);
    url.searchParams.set("api_key", key);
    return { work: await fetchOpenAlexJson(url, "Seed resolution"), resolution: "identifier" };
  }
  const url = new URL("https://api.openalex.org/works");
  url.searchParams.set("search", query);
  url.searchParams.set("per_page", "5");
  url.searchParams.set("api_key", key);
  const payload = await fetchOpenAlexJson(url, "Seed search");
  if (!payload.results?.length) throw new Error("No OpenAlex work matched this title or URL.");
  return { work: payload.results[0], resolution: "title search" };
}

async function fetchOpenAlexWorks(ids, key, onBatch = () => {}) {
  const shortIds = [...new Set(ids.map((id) => String(id).split("/").pop()).filter((id) => /^W\d+$/i.test(id)))];
  const results = [];
  for (let offset = 0; offset < shortIds.length; offset += 100) {
    const batch = shortIds.slice(offset, offset + 100);
    const url = new URL("https://api.openalex.org/works");
    url.searchParams.set("filter", `ids.openalex:${batch.join("|")}`);
    url.searchParams.set("per_page", String(batch.length));
    url.searchParams.set("api_key", key);
    const payload = await fetchOpenAlexJson(url, "Reference batch");
    results.push(...(payload.results || []));
    onBatch(results.length, shortIds.length);
  }
  return results;
}

function pickReferenceCandidates(frontier, seenIds, strategy, limit) {
  if (limit <= 0) return [];
  const ordered = strategy === "focused"
    ? frontier.slice().sort((a, b) => Number(b.cited_by_count || 0) - Number(a.cited_by_count || 0))
    : frontier;
  const lists = ordered.map((work) => [...new Set(work.referenced_works || [])].filter((id) => !seenIds.has(id)));
  const picked = [];
  const localSeen = new Set();
  const add = (id) => {
    if (!id || seenIds.has(id) || localSeen.has(id) || picked.length >= limit) return;
    localSeen.add(id);
    picked.push(id);
  };

  if (strategy === "complete") {
    lists.forEach((list) => list.forEach(add));
    return picked;
  }

  const perBranchCap = strategy === "focused" ? 8 : Infinity;
  let cursor = 0;
  let found = true;
  while (picked.length < limit && found) {
    found = false;
    lists.forEach((list) => {
      if (cursor < Math.min(list.length, perBranchCap)) {
        add(list[cursor]);
        found = true;
      }
    });
    cursor += 1;
  }
  return picked;
}

async function loadOpenAlexGraph() {
  const query = $("#openalex-seed").value.trim();
  const key = $("#openalex-key").value.trim();
  if (!query || !key) { toast("OpenAlex needs two fields", "Provide a DOI, title or work ID and an API key.", "error"); return; }
  const button = $("#load-openalex-button");
  const requestedDepth = Number($("#depth-range").value || state.settings.depth);
  const nodeBudget = Number($("#budget-range").value || state.settings.budget);
  state.settings.depth = requestedDepth;
  state.settings.budget = nodeBudget;
  button.disabled = true;
  button.textContent = "Resolving seed…";
  try {
    const { work: root, resolution } = await resolveOpenAlexSeed(query, key);
    const worksById = new Map([[root.id, root]]);
    const depthById = new Map([[root.id, 0]]);
    const attemptedIds = new Set([root.id]);
    let frontier = [root];
    let layersCompleted = 0;

    for (let layer = 1; layer <= requestedDepth && worksById.size < nodeBudget; layer += 1) {
      const remaining = nodeBudget - worksById.size;
      const candidates = pickReferenceCandidates(frontier, attemptedIds, state.settings.traversal, remaining);
      if (!candidates.length) break;
      candidates.forEach((id) => attemptedIds.add(id));
      button.textContent = `Layer ${layer}/${requestedDepth} · 0/${candidates.length}`;
      const fetched = await fetchOpenAlexWorks(candidates, key, (done, total) => {
        button.textContent = `Layer ${layer}/${requestedDepth} · ${done}/${total}`;
      });
      fetched.forEach((work) => {
        if (worksById.size >= nodeBudget) return;
        worksById.set(work.id, work);
        depthById.set(work.id, -layer);
      });
      frontier = fetched.filter((work) => worksById.has(work.id));
      if (!frontier.length) break;
      layersCompleted = layer;
    }

    const works = [...worksById.values()];
    const nodes = works.map((work) => openAlexNode(work, depthById.get(work.id) || 0, work.id === root.id));
    const nodeIds = new Set(nodes.map((node) => node.id));
    const edges = [];
    works.forEach((work) => {
      (work.referenced_works || []).forEach((target) => {
        if (nodeIds.has(target)) edges.push({ id: `oa-${edges.length}`, source: work.id, target, type: "citation", directed: true, intent: work.id === root.id ? "seed reference" : "reference", confidence: .96, provenance: "OpenAlex" });
      });
    });
    const topicIds = [...new Set(nodes.map((node) => node.cluster))];
    const palette = ["#8574c9", "#5f86c8", "#4faaa4", "#bc728e", "#bd8b51", "#718095"];
    state.graph = {
      schemaVersion: "1.0.0",
      manifest: {
        id: `openalex-${Date.now()}`,
        title: root.title || root.display_name || "OpenAlex research map",
        seedIds: [root.id],
        generatedAt: new Date().toISOString(),
        provider: "OpenAlex live",
        edgeDirection: "source-cites-target",
        traversal: { direction: "references", depth: requestedDepth, nodeBudget, strategy: state.settings.traversal },
        coverage: { layersCompleted, resolvedWorks: nodes.length, attemptedWorks: attemptedIds.size, resolution }
      },
      clusters: topicIds.map((id, index) => ({ id, label: id, color: palette[index % palette.length] })), nodes, edges
    };
    state.selectedId = root.id;
    state.settings.dataMode = "openalex";
    state.positions.clear();
    renderDetails();
    renderGraph(true);
    applySettings();
    fitGraph();
    toast("Live map built", `${nodes.length} OpenAlex works · ${edges.length} citation edges · ${layersCompleted} layers`);
  } catch (error) {
    toast("OpenAlex build failed", error.message, "error");
  } finally {
    button.disabled = false;
    button.textContent = "Build live map";
  }
}

function exportGraph() {
  const payload = JSON.stringify(state.graph, null, 2);
  const blob = new Blob([payload], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${state.graph.manifest?.id || "scholarnexus-map"}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  toast("Graph Package exported", "JSON includes the manifest, nodes, relations and provenance fields.");
}

function resolveSeed() {
  const value = $("#seed-input").value.trim();
  if (!value) { toast("Add a seed paper", "Enter a title, DOI, URL or identifier.", "error"); return; }
  const match = state.graph.nodes.find((node) => node.title.toLowerCase().includes(value.toLowerCase()));
  elements.newMapModal.hidden = true;
  if (match) {
    selectNode(match.id);
    focusNode(match.id);
    toast("Seed resolved in demo graph", match.title);
  } else {
    openSettings();
    setDataMode("openalex");
    $("#openalex-seed").value = value;
    toast("Choose a data strategy", "Use OpenAlex BYOK for a live seed or Prompt / Paste for an existing package.");
  }
}

function bindEvents() {
  $("#settings-button").addEventListener("click", openSettings);
  $("#settings-close").addEventListener("click", closeSettings);
  elements.settingsBackdrop.addEventListener("click", closeSettings);
  $("#apply-settings").addEventListener("click", applySettings);
  $("#reset-settings").addEventListener("click", () => { state.settings = { ...defaultSettings }; syncSettingsUI(); });
  $$(".mode-card").forEach((card) => card.addEventListener("click", () => setDataMode(card.dataset.mode)));
  $$("#traversal-control button").forEach((button) => button.addEventListener("click", () => { state.settings.traversal = button.dataset.traversal; syncSettingsUI(); }));
  $("#depth-range").addEventListener("input", (event) => { $("#depth-value").textContent = event.target.value; });
  $("#budget-range").addEventListener("input", (event) => { $("#budget-value").textContent = event.target.value; });
  $$("#theme-options button").forEach((button) => button.addEventListener("click", () => { state.settings.theme = button.dataset.theme; document.documentElement.dataset.theme = state.settings.theme; syncSettingsUI(); renderGraph(false); }));
  $("#theme-toggle").addEventListener("click", () => { state.settings.theme = state.settings.theme === "dark" ? "light" : "dark"; document.documentElement.dataset.theme = state.settings.theme; syncSettingsUI(); renderGraph(false); });
  $("#load-json-button").addEventListener("click", loadPastedGraph);
  $("#load-openalex-button").addEventListener("click", loadOpenAlexGraph);

  $$("#layout-control button").forEach((button) => button.addEventListener("click", () => {
    state.layout = button.dataset.layout;
    $$("#layout-control button").forEach((item) => item.classList.toggle("active", item === button));
    renderGraph(true); fitGraph();
  }));
  $("#citation-toggle").addEventListener("click", (event) => { state.showCitation = !state.showCitation; event.currentTarget.classList.toggle("active", state.showCitation); renderGraph(false); });
  $("#semantic-toggle").addEventListener("click", (event) => { state.showSemantic = !state.showSemantic; event.currentTarget.classList.toggle("active", state.showSemantic); renderGraph(false); });
  $("#fit-button").addEventListener("click", () => { fitGraph(); renderGraph(false); });
  $("#zoom-in-button").addEventListener("click", () => setZoom(state.zoom + .15));
  $("#zoom-out-button").addEventListener("click", () => setZoom(state.zoom - .15));
  $("#zoom-label").addEventListener("click", () => { fitGraph(); renderGraph(false); });
  $("#paper-search").addEventListener("input", (event) => { state.query = event.target.value; state.selectedId = null; renderGraph(false); });
  $("#details-close").addEventListener("click", () => { state.selectedId = null; elements.details.classList.remove("open"); renderGraph(false); });
  $("#export-button").addEventListener("click", exportGraph);
  $("#coverage-button").addEventListener("click", () => toast("Crawl manifest", `${state.graph.manifest?.provider || "unknown source"} · ${state.graph.nodes.length} nodes · generated ${state.graph.manifest?.generatedAt?.slice(0, 10) || "unknown"}`));
  $("#expand-button").addEventListener("click", () => toast("Expansion ready", "Choose a node or switch to OpenAlex BYOK. Demo mode makes no external requests."));

  $("#new-map-button").addEventListener("click", () => { elements.newMapModal.hidden = false; setTimeout(() => $("#seed-input").focus(), 0); });
  $("#new-map-close").addEventListener("click", () => { elements.newMapModal.hidden = true; });
  elements.newMapModal.addEventListener("click", (event) => { if (event.target === elements.newMapModal) elements.newMapModal.hidden = true; });
  $("#resolve-seed-button").addEventListener("click", resolveSeed);
  $("#seed-input").addEventListener("keydown", (event) => { if (event.key === "Enter") resolveSeed(); });
  $$(".example-seeds button").forEach((button) => button.addEventListener("click", () => { $("#seed-input").value = button.textContent; resolveSeed(); }));

  elements.canvas.addEventListener("wheel", (event) => { event.preventDefault(); setZoom(state.zoom * (event.deltaY > 0 ? .91 : 1.1)); }, { passive: false });
  elements.canvas.addEventListener("pointerdown", (event) => {
    if (event.target.closest?.(".node-group")) return;
    state.dragging = true; state.pointerStart = { x: event.clientX, y: event.clientY, panX: state.panX, panY: state.panY };
    elements.canvas.classList.add("dragging"); elements.canvas.setPointerCapture(event.pointerId);
  });
  elements.canvas.addEventListener("pointermove", (event) => {
    if (!state.dragging) return;
    state.panX = state.pointerStart.panX + event.clientX - state.pointerStart.x;
    state.panY = state.pointerStart.panY + event.clientY - state.pointerStart.y;
    updateViewport();
  });
  elements.canvas.addEventListener("pointerup", () => { state.dragging = false; elements.canvas.classList.remove("dragging"); });
  elements.canvas.addEventListener("click", (event) => { if (event.target === elements.canvas) { state.selectedId = null; renderGraph(false); } });

  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); $("#paper-search").focus(); }
    if (event.key === "Escape") { hideHover(); closeSettings(); elements.newMapModal.hidden = true; }
    if (!event.metaKey && !event.ctrlKey && event.key.toLowerCase() === "n" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) { elements.newMapModal.hidden = false; }
    if (!event.metaKey && !event.ctrlKey && event.key.toLowerCase() === "r" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) { fitGraph(); renderGraph(false); }
  });
}

function initialise() {
  document.documentElement.dataset.theme = state.settings.theme;
  bindEvents();
  syncSettingsUI();
  renderDetails();
  renderGraph(true);
  fitGraph();
  const queued = state.graph.nodes.filter((node) => node.readingStatus === "queued").length;
  $("#queue-count").textContent = queued;
}

initialise();
