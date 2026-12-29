import { useMemo } from "react";
import {
  DIMENSION_KEYS,
  DIMENSION_LABELS,
  GRADE_LABELS,
  parseEval,
  trendStats,
} from "../lib/evals";

const TREND_META = {
  improving: { label: "Improving ↑", color: "#00c07a" },
  declining: { label: "Declining ↓", color: "#ff2d78" },
  steady: { label: "Steady →", color: "#ff9d00" },
};

const GRADE_COLOR = {
  strong: "#00c07a",
  solid: "#ff9d00",
  "needs-work": "#ff2d78",
};

function scoreColor(score) {
  if (score >= 80) return "#00c07a";
  if (score >= 55) return "#ff9d00";
  return "#ff2d78";
}

function TrendChart({ timeline, t }) {
  const width = 640;
  const height = 180;
  const padX = 34;
  const padY = 22;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  if (!timeline.length) return null;

  const points = timeline.map((item, i) => {
    const x = timeline.length === 1 ? width / 2 : padX + (i * innerW) / (timeline.length - 1);
    const y = padY + innerH - (item.score / 100) * innerH;
    return { ...item, x, y };
  });

  const path = points.map((p) => `${p.x},${p.y}`).join(" ");
  const gridScores = [0, 50, 80, 100];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: "100%", height: "auto", display: "block" }}
      role="img"
      aria-label="Quality score over time"
    >
      {gridScores.map((s) => {
        const y = padY + innerH - (s / 100) * innerH;
        return (
          <g key={s}>
            <line
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke={s === 80 ? "#00c07a" : t.panelBorder + "33"}
              strokeDasharray={s === 80 ? "4 4" : "2 4"}
              strokeWidth="1"
            />
            <text x={6} y={y + 3} fontSize="9" fill={t.textMuted}>
              {s}
            </text>
          </g>
        );
      })}
      {points.length > 1 && (
        <polyline
          points={path}
          fill="none"
          stroke={t.accent1}
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {points.map((p) => (
        <g key={p.id}>
          <circle cx={p.x} cy={p.y} r="4" fill={scoreColor(p.score)} stroke={t.bg} strokeWidth="1.5">
            <title>{`${p.title || "Untitled"} — ${p.score}/100`}</title>
          </circle>
        </g>
      ))}
    </svg>
  );
}

function MetricCard({ label, value, sub, color, t }) {
  return (
    <div
      style={{
        background: t.panelBg,
        border: `2px solid ${color}`,
        borderRadius: t.cornerStyle,
        padding: "12px 14px",
        boxShadow: t.id === "NEON" ? `0 0 12px ${color}22` : t.panelShadow,
      }}
    >
      <div style={{ fontFamily: t.headerFont, fontSize: "26px", color, lineHeight: 1 }}>{value}</div>
      <div
        style={{
          fontFamily: t.bodyFont,
          fontSize: "9px",
          color: t.textMuted,
          letterSpacing: "1.5px",
          textTransform: "uppercase",
          marginTop: "4px",
        }}
      >
        {label}
      </div>
      {sub && (
        <div style={{ fontFamily: t.bodyFont, fontSize: "10px", color: t.text, marginTop: "4px" }}>
          {sub}
        </div>
      )}
    </div>
  );
}

export default function EvalsTab({ entries, t, onDeepScan, deepScanId }) {
  const stats = useMemo(() => trendStats(entries), [entries]);
  const trend = TREND_META[stats.trend];

  if (!entries.length) {
    return (
      <div
        style={{
          textAlign: "center",
          padding: "60px 20px",
          border: `2px dashed ${t.panelBorder}`,
          borderRadius: t.cornerStyle,
          background: t.panelBg,
        }}
      >
        <div
          style={{
            fontFamily: t.headerFont,
            fontSize: "22px",
            color: t.accent1,
            letterSpacing: "3px",
            marginBottom: "10px",
          }}
        >
          NO EVALS YET
        </div>
        <div style={{ fontFamily: t.bodyFont, fontSize: "12px", color: t.textMuted }}>
          Add playbook entries first. Every entry gets a rule-based quality score on save, and
          trends will show here.
        </div>
      </div>
    );
  }

  const weakest = DIMENSION_KEYS.reduce(
    (min, key) => (stats.dimensions[key] < stats.dimensions[min] ? key : min),
    DIMENSION_KEYS[0],
  );
  const weakestScore = stats.dimensions[weakest];

  const ordered = [...entries].sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || "")),
  );

  return (
    <div>
      {/* Headline metrics */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: "10px",
          marginBottom: "18px",
        }}
      >
        <MetricCard
          label="Average Quality"
          value={`${stats.avgScore}/100`}
          sub={GRADE_LABELS[stats.avgScore >= 80 ? "strong" : stats.avgScore >= 55 ? "solid" : "needs-work"]}
          color={scoreColor(stats.avgScore)}
          t={t}
        />
        <MetricCard
          label="Quality Trend"
          value={trend.label}
          sub={
            stats.delta === 0
              ? "recent vs previous entries"
              : `${stats.delta > 0 ? "+" : ""}${stats.delta} pts (recent vs previous)`
          }
          color={trend.color}
          t={t}
        />
        <MetricCard
          label="Deep AI Scans"
          value={`${stats.aiScanned}/${stats.total}`}
          sub="rubric-scored by LLM"
          color={t.accent3}
          t={t}
        />
        <MetricCard
          label="Proven Entries"
          value={`${Math.round((stats.proven / stats.total) * 100)}%`}
          sub={`${stats.proven} of ${stats.total} proven`}
          color={t.accent1}
          t={t}
        />
      </div>

      {/* Trend chart */}
      <div
        style={{
          background: t.panelBg,
          border: `2px solid ${t.panelBorder}`,
          borderRadius: t.cornerStyle,
          padding: "14px 16px",
          marginBottom: "18px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            gap: "10px",
            flexWrap: "wrap",
            marginBottom: "6px",
          }}
        >
          <div
            style={{
              fontFamily: t.headerFont,
              fontSize: "13px",
              color: t.accent1,
              letterSpacing: "2px",
              textTransform: "uppercase",
            }}
          >
            Quality Over Time
          </div>
          <div style={{ fontFamily: t.bodyFont, fontSize: "10px", color: t.textMuted }}>
            {stats.total} scored entr{stats.total === 1 ? "y" : "ies"} · newest on the right
          </div>
        </div>
        <TrendChart timeline={stats.timeline} t={t} />
      </div>

      {/* Dimension averages */}
      <div
        style={{
          background: t.panelBg,
          border: `2px solid ${t.panelBorder}`,
          borderRadius: t.cornerStyle,
          padding: "14px 16px",
          marginBottom: "18px",
        }}
      >
        <div
          style={{
            fontFamily: t.headerFont,
            fontSize: "13px",
            color: t.accent1,
            letterSpacing: "2px",
            textTransform: "uppercase",
            marginBottom: "10px",
          }}
        >
          Quality Dimensions
        </div>
        {DIMENSION_KEYS.map((key) => {
          const value = stats.dimensions[key];
          return (
            <div
              key={key}
              style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}
            >
              <div
                style={{
                  width: "150px",
                  flexShrink: 0,
                  fontFamily: t.bodyFont,
                  fontSize: "11px",
                  color: t.text,
                }}
              >
                {DIMENSION_LABELS[key]}
              </div>
              <div
                style={{
                  flex: 1,
                  height: "10px",
                  background: t.panelBorder + "22",
                  borderRadius: "2px",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${value}%`,
                    height: "100%",
                    background: scoreColor(value),
                  }}
                />
              </div>
              <div
                style={{
                  width: "38px",
                  textAlign: "right",
                  fontFamily: t.bodyFont,
                  fontSize: "11px",
                  color: scoreColor(value),
                  fontWeight: "700",
                }}
              >
                {value}
              </div>
            </div>
          );
        })}
        <div style={{ fontFamily: t.bodyFont, fontSize: "11px", color: t.textMuted, marginTop: "10px" }}>
          Weakest dimension:{" "}
          <strong style={{ color: scoreColor(weakestScore) }}>
            {DIMENSION_LABELS[weakest]} ({weakestScore})
          </strong>
          . Improve it by adding context, constraints and concrete output examples to your prompts.
        </div>
      </div>

      {/* Bands + tools */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: "12px",
          marginBottom: "18px",
        }}
      >
        <div
          style={{
            background: t.panelBg,
            border: `2px solid ${t.panelBorder}`,
            borderRadius: t.cornerStyle,
            padding: "14px 16px",
          }}
        >
          <div
            style={{
              fontFamily: t.headerFont,
              fontSize: "13px",
              color: t.accent1,
              letterSpacing: "2px",
              textTransform: "uppercase",
              marginBottom: "10px",
            }}
          >
            Distribution
          </div>
          {Object.keys(GRADE_LABELS).map((grade) => {
            const count = stats.bands[grade] || 0;
            const pct = stats.total ? Math.round((count / stats.total) * 100) : 0;
            return (
              <div
                key={grade}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "6px 0",
                  borderBottom: `1px solid ${t.panelBorder}22`,
                  fontFamily: t.bodyFont,
                  fontSize: "11px",
                  color: t.text,
                }}
              >
                <span style={{ color: GRADE_COLOR[grade], fontWeight: "700" }}>
                  {GRADE_LABELS[grade]}
                </span>
                <span>
                  {count} · {pct}%
                </span>
              </div>
            );
          })}
        </div>

        <div
          style={{
            background: t.panelBg,
            border: `2px solid ${t.panelBorder}`,
            borderRadius: t.cornerStyle,
            padding: "14px 16px",
          }}
        >
          <div
            style={{
              fontFamily: t.headerFont,
              fontSize: "13px",
              color: t.accent1,
              letterSpacing: "2px",
              textTransform: "uppercase",
              marginBottom: "10px",
            }}
          >
            Average by Tool
          </div>
          {stats.toolAverages.map((tool) => (
            <div
              key={tool.tool}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "6px 0",
                borderBottom: `1px solid ${t.panelBorder}22`,
                fontFamily: t.bodyFont,
                fontSize: "11px",
                color: t.text,
              }}
            >
              <span>
                {tool.tool} <span style={{ color: t.textMuted }}>({tool.count})</span>
              </span>
              <span style={{ color: scoreColor(tool.avg), fontWeight: "700" }}>{tool.avg}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Per-entry list + deep AI scan */}
      <div
        style={{
          background: t.panelBg,
          border: `2px solid ${t.panelBorder}`,
          borderRadius: t.cornerStyle,
          padding: "14px 16px",
        }}
      >
        <div
          style={{
            fontFamily: t.headerFont,
            fontSize: "13px",
            color: t.accent1,
            letterSpacing: "2px",
            textTransform: "uppercase",
            marginBottom: "4px",
          }}
        >
          Entries
        </div>
        <div style={{ fontFamily: t.bodyFont, fontSize: "10px", color: t.textMuted, marginBottom: "12px" }}>
          Rule-based scores update on every save. “Deep AI scan” asks the LLM for a 6-dimension
          rubric, strengths, gaps, next steps and an improved prompt (uses 1 free OpenRouter call).
        </div>
        {ordered.map((entry) => {
          const ev = parseEval(entry);
          const scanning = deepScanId === entry.id;
          let ai = null;
          if (ev.source === "ai") {
            try {
              ai = JSON.parse(entry.evalJson || "{}");
            } catch {
              ai = null;
            }
          }
          return (
            <div
              key={entry.id}
              style={{
                border: `1px solid ${t.panelBorder}33`,
                borderRadius: "4px",
                padding: "10px 12px",
                marginBottom: "8px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontFamily: t.bodyFont,
                      fontSize: "12px",
                      color: t.text,
                      fontWeight: "700",
                    }}
                  >
                    {entry.title}
                  </div>
                  <div style={{ fontFamily: t.bodyFont, fontSize: "9px", color: t.textMuted }}>
                    {entry.tool} · {formatShortDate(entry.createdAt)} ·{" "}
                    {ev.source === "ai" ? "AI rubric" : "heuristic"}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span
                    style={{
                      fontFamily: t.bodyFont,
                      fontSize: "11px",
                      fontWeight: "700",
                      color: scoreColor(ev.score),
                      border: `1px solid ${scoreColor(ev.score)}`,
                      borderRadius: "3px",
                      padding: "3px 8px",
                    }}
                  >
                    {ev.score}/100 · {GRADE_LABELS[ev.grade]}
                  </span>
                  <button
                    onClick={() => onDeepScan(entry)}
                    disabled={scanning || deepScanId != null}
                    style={{
                      background: ev.source === "ai" ? "transparent" : t.accent1,
                      border: `1.5px solid ${t.accent1}`,
                      color: ev.source === "ai" ? t.accent1 : t.id === "NEON" ? "#000" : "#fff",
                      borderRadius: "3px",
                      padding: "4px 9px",
                      fontSize: "10px",
                      fontFamily: t.bodyFont,
                      fontWeight: "700",
                      cursor: scanning || deepScanId != null ? "not-allowed" : "pointer",
                      opacity: deepScanId != null && !scanning ? 0.5 : 1,
                    }}
                  >
                    {scanning ? "Scanning…" : ev.source === "ai" ? "Re-scan AI" : "Deep AI scan"}
                  </button>
                </div>
              </div>
              {ai && (
                <div
                  style={{
                    marginTop: "8px",
                    fontFamily: t.bodyFont,
                    fontSize: "11px",
                    color: t.text,
                    lineHeight: 1.5,
                  }}
                >
                  {ai.summary && <div>{ai.summary}</div>}
                  {Array.isArray(ai.gaps) && ai.gaps.length > 0 && (
                    <div style={{ color: t.textMuted, marginTop: "4px" }}>
                      <strong style={{ color: "#ff9d00" }}>Gaps:</strong> {ai.gaps.join(" · ")}
                    </div>
                  )}
                  {Array.isArray(ai.nextSteps) && ai.nextSteps.length > 0 && (
                    <div style={{ color: t.textMuted, marginTop: "2px" }}>
                      <strong style={{ color: t.accent1 }}>Next:</strong> {ai.nextSteps.join(" · ")}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function formatShortDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  } catch {
    return "—";
  }
}
