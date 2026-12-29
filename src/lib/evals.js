// Quality evaluation helpers: deterministic heuristic scoring + trend stats.
// AI rubric scores are produced server-side by `enrichEntry` and stored in `evalJson`.

export const DIMENSION_LABELS = {
  clarity: "Clarity",
  specificity: "Specificity",
  context: "Context",
  modelUnderstanding: "Model Understanding",
  outputEffectiveness: "Output Effectiveness",
  readiness: "Readiness",
};

export const DIMENSION_KEYS = Object.keys(DIMENSION_LABELS);

export function gradeFor(score) {
  if (score >= 80) return "strong";
  if (score >= 55) return "solid";
  return "needs-work";
}

export const GRADE_LABELS = {
  strong: "Strong",
  solid: "Solid",
  "needs-work": "Needs work",
};

function clamp(n) {
  const v = Number.isFinite(n) ? n : 0;
  return Math.max(0, Math.min(100, Math.round(v)));
}

// Canonical payload signed by the provenance Lambda. Keep in sync with what
// `handleSave` passes to `sealEntry` and what `handleVerify` recomputes.
export function canonicalPayload(entry) {
  return JSON.stringify([
    entry.title || "",
    entry.prompt || "",
    entry.output || "",
    entry.tool || "",
    entry.modelVersion || "",
    entry.status || "",
    entry.context || "",
    Array.isArray(entry.tags) ? entry.tags : [],
    Number.isFinite(Number(entry.seq)) ? Number(entry.seq) : 0,
    entry.prevHash || "",
  ]);
}

export function heuristicEval(entry) {
  const title = String(entry.title || "").trim();
  const prompt = String(entry.prompt || "").trim();
  const output = String(entry.output || "").trim();
  const context = String(entry.context || "").trim();
  const tags = Array.isArray(entry.tags) ? entry.tags : [];
  const status = entry.status || "IN_PROGRESS";

  const words = prompt.split(/\s+/).filter(Boolean).length;
  const hasRole = /you are|act as|as an?\b|role\s*:/i.test(prompt);
  const hasConstraint = /must|should|only|format|json|avoid|do not|limit|output|steps?|cite/i.test(prompt);
  const hasExample = /example|e\.g\.|for instance|input\s*:|output\s*:/i.test(prompt);

  const dims = {
    clarity: clamp(25 + Math.min(words, 25) + (title.length >= 8 ? 20 : 0) + (hasRole ? 10 : 0)),
    specificity: clamp(25 + Math.min(words, 30) + (hasConstraint ? 20 : 0) + (hasExample ? 15 : 0)),
    context: clamp(
      20 +
        (context.length > 20 ? 45 : context.length > 0 ? 20 : 0) +
        (tags.length ? 10 : 0) +
        (output.length > 20 ? 15 : 0),
    ),
    modelUnderstanding: clamp(
      20 +
        (hasRole ? 20 : 0) +
        (hasConstraint ? 20 : 0) +
        (entry.modelVersion ? 20 : 0) +
        Math.min(words * 1.2, 20),
    ),
    outputEffectiveness: clamp(
      output.length >= 100 ? 95 : output.length >= 40 ? 75 : output.length > 0 ? 50 : 15,
    ),
    readiness: clamp(
      (status === "PROVEN" ? 85 : status === "TESTED" ? 65 : 35) +
        (tags.length ? 5 : 0) +
        (entry.modelVersion ? 5 : 0) +
        (entry.provenanceHash ? 5 : 0),
    ),
  };

  const score = clamp(
    (dims.clarity +
      dims.specificity +
      dims.context +
      dims.modelUnderstanding +
      dims.outputEffectiveness +
      dims.readiness) /
      6,
  );

  return {
    score,
    dimensions: dims,
    grade: gradeFor(score),
    summary: "Rule-based estimate from prompt, output, context and readiness.",
    strengths: [],
    gaps: [],
    nextSteps: [],
    source: "heuristic",
  };
}

export function parseEval(entry) {
  if (entry && entry.evalJson) {
    try {
      const parsed = JSON.parse(entry.evalJson);
      if (parsed && parsed.dimensions) {
        const dimensions = {};
        for (const key of DIMENSION_KEYS) {
          const stored = Number(parsed.dimensions[key]);
          dimensions[key] = Number.isFinite(stored)
            ? clamp(stored)
            : heuristicEval(entry).dimensions[key];
        }
        const score = clamp(Number.isFinite(Number(parsed.score)) ? Number(parsed.score) : entry.qualityScore);
        return {
          ...parsed,
          score,
          dimensions,
          grade: parsed.grade || gradeFor(score),
          source: parsed.source || entry.evalSource || "heuristic",
        };
      }
    } catch {
      // fall through to heuristic
    }
  }
  const heur = heuristicEval(entry);
  if (entry && Number.isFinite(Number(entry.qualityScore))) {
    heur.score = clamp(Number(entry.qualityScore));
    heur.grade = gradeFor(heur.score);
  }
  heur.source = entry?.evalSource || "heuristic";
  return heur;
}

function average(values) {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function trendStats(entries) {
  const list = (entries || [])
    .map((entry) => ({ entry, eval: parseEval(entry) }))
    .sort((a, b) => String(a.entry.createdAt || "").localeCompare(String(b.entry.createdAt || "")));

  const scores = list.map((x) => x.eval.score);
  const avgScore = Math.round(average(scores));

  const recent = scores.slice(-5);
  const previous = scores.slice(0, Math.max(0, scores.length - 5)).slice(-5);
  let trend = "steady";
  let delta = 0;
  if (recent.length && previous.length) {
    delta = Math.round(average(recent) - average(previous));
    if (delta >= 4) trend = "improving";
    else if (delta <= -4) trend = "declining";
  } else if (scores.length >= 2) {
    delta = Math.round(scores[scores.length - 1] - scores[0]);
    if (delta >= 8) trend = "improving";
    else if (delta <= -8) trend = "declining";
  }

  const dimensions = {};
  for (const key of DIMENSION_KEYS) {
    dimensions[key] = Math.round(average(list.map((x) => x.eval.dimensions[key])));
  }

  const bands = { strong: 0, solid: 0, "needs-work": 0 };
  for (const x of list) bands[x.eval.grade] = (bands[x.eval.grade] || 0) + 1;

  const byTool = {};
  for (const x of list) {
    const tool = x.entry.tool || "OTHER";
    if (!byTool[tool]) byTool[tool] = { count: 0, total: 0 };
    byTool[tool].count += 1;
    byTool[tool].total += x.eval.score;
  }
  const toolAverages = Object.entries(byTool)
    .map(([tool, v]) => ({ tool, count: v.count, avg: Math.round(v.total / v.count) }))
    .sort((a, b) => b.avg - a.avg);

  return {
    total: list.length,
    avgScore,
    trend,
    delta,
    dimensions,
    bands,
    toolAverages,
    timeline: list.map((x) => ({
      id: x.entry.id,
      title: x.entry.title,
      createdAt: x.entry.createdAt,
      score: x.eval.score,
      grade: x.eval.grade,
      source: x.eval.source,
    })),
    aiScanned: list.filter((x) => x.eval.source === "ai").length,
    proven: (entries || []).filter((e) => e.status === "PROVEN").length,
  };
}
