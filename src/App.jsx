import { useState, useEffect } from "react";
import { generateClient } from "aws-amplify/data";
import { useAuthenticator } from "@aws-amplify/ui-react";
import EvalsTab from "./components/EvalsTab";
import AgitaTab from "./components/AgitaTab";
import { canonicalPayload, heuristicEval, parseEval } from "./lib/evals";

const client = generateClient();

// ─── Theme tokens ─────────────────────────────────────────────
const THEMES = {
  NEON: {
    id: "NEON",
    label: "Neon",
    bg: "#080810",
    panelBg: "#0d0d1a",
    panelBorder: "#00ff9d",
    accent1: "#00ff9d",
    accent2: "#ff2d78",
    accent3: "#7b61ff",
    text: "#e8fff4",
    textMuted: "#6b7db3",
    headerFont: "'Orbitron', monospace",
    bodyFont: "'JetBrains Mono', monospace",
    tagBg: "#0a1a12",
    tagText: "#00ff9d",
    bubbleBg: "#0d1a2a",
    bubbleBorder: "#00ff9d",
    statusColors: { IN_PROGRESS: "#7b61ff", TESTED: "#ff9d00", PROVEN: "#00ff9d" },
    halftone: false,
    scanlines: true,
    cornerStyle: "0px",
    panelShadow: "0 0 20px #00ff9d33, 0 0 40px #00ff9d11",
    speechTail: "#00ff9d",
  },
  RETRO: {
    id: "RETRO",
    label: "Retro",
    bg: "#f5e6c8",
    panelBg: "#fffdf0",
    panelBorder: "#1a1a1a",
    accent1: "#e8000a",
    accent2: "#0057b7",
    accent3: "#f5c518",
    text: "#1a1a1a",
    textMuted: "#555",
    headerFont: "'Bangers', cursive",
    bodyFont: "'Comic Neue', cursive",
    tagBg: "#f5c518",
    tagText: "#1a1a1a",
    bubbleBg: "#fffdf0",
    bubbleBorder: "#1a1a1a",
    statusColors: { IN_PROGRESS: "#0057b7", TESTED: "#f5c518", PROVEN: "#e8000a" },
    halftone: true,
    scanlines: false,
    cornerStyle: "4px",
    panelShadow: "4px 4px 0 #1a1a1a",
    speechTail: "#1a1a1a",
  },
  MANGA: {
    id: "MANGA",
    label: "Manga",
    bg: "#f0f0f0",
    panelBg: "#ffffff",
    panelBorder: "#111",
    accent1: "#111",
    accent2: "#555",
    accent3: "#888",
    text: "#111",
    textMuted: "#666",
    headerFont: "'Bangers', cursive",
    bodyFont: "'Comic Neue', cursive",
    tagBg: "#111",
    tagText: "#fff",
    bubbleBg: "#ffffff",
    bubbleBorder: "#111",
    statusColors: { IN_PROGRESS: "#888", TESTED: "#444", PROVEN: "#111" },
    halftone: false,
    scanlines: false,
    cornerStyle: "0px",
    panelShadow: "3px 3px 0 #111",
    speechTail: "#111",
  },
};

// ─── Contrast helpers ────────────────────────────────────────
// Keeps text readable when a colour from one theme is painted on a
// surface from another (e.g. the theme toggles in the navbar).
function hexToRgb(hex) {
  const h = String(hex).replace("#", "");
  const full = h.length === 3 ? h.split("").map(c => c + c).join("") : h;
  return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16));
}
function rgbToHex([r, g, b]) {
  return "#" + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
}
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
function blend(fgHex, bgHex, alpha) {
  const f = hexToRgb(fgHex), b = hexToRgb(bgHex);
  return rgbToHex(f.map((v, i) => b[i] + (v - b[i]) * alpha));
}
// Returns `preferred` if it reads on `bg`; otherwise nudges it toward
// black/white until it does, so the hue survives but the text never vanishes.
function readable(preferred, bg, min = 4.5) {
  if (contrast(preferred, bg) >= min) return preferred;
  // Pick whichever extreme reads better, then nudge `preferred` toward it
  // only as far as needed so the hue survives.
  const extremes = ["#ffffff", "#000000"].sort((x, y) => contrast(y, bg) - contrast(x, bg));
  const toward = extremes[0];
  for (let a = 0.15; a <= 1.0001; a += 0.15) {
    const mixed = blend(toward, preferred, Math.min(a, 1));
    if (contrast(mixed, bg) >= min) return mixed;
  }
  return toward;
}

const TOOLS = ["CLAUDE", "CHATGPT", "GROK", "GEMINI", "CURSOR", "OTHER"];
const STATUSES = ["IN_PROGRESS", "TESTED", "PROVEN"];
const TAGS = [
  "RAG", "EMBEDDINGS", "FINE_TUNING", "LLM_INFERENCE", "PROMPT_ENGINEERING", "AGENTS",
  "DEFI", "ETHEREUM_AI", "WEB3", "SMART_CONTRACTS", "TOKENOMICS",
  "PRODUCTIVITY", "CODE_GEN", "DATA_ANALYSIS", "AUTOMATION",
  "PROVENANCE", "PROOF_OF_WORK", "TEST_DRIVEN", "KV_OPTIMIZATION", "AI_TUNING",
];

const TOOL_ICONS = {
  CLAUDE: "🟠", CHATGPT: "🟢", GROK: "⚡", GEMINI: "💎", CURSOR: "🖱️", OTHER: "🔮",
};

const STATUS_LABELS = {
  IN_PROGRESS: "In Progress", TESTED: "Tested", PROVEN: "Proven ✓",
};

function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

// ─── Speech Bubble ───────────────────────────────────────────
function SpeechBubble({ text, theme, style = {} }) {
  const t = THEMES[theme];
  return (
    <div style={{
      position: "relative",
      background: t.bubbleBg,
      border: `2px solid ${t.bubbleBorder}`,
      borderRadius: theme === "NEON" ? "8px" : "16px",
      padding: "10px 14px",
      fontFamily: t.bodyFont,
      fontSize: "12px",
      color: t.text,
      lineHeight: 1.5,
      marginBottom: "8px",
      ...style,
    }}>
      {text}
      <div style={{
        position: "absolute",
        bottom: "-10px",
        left: "20px",
        width: 0,
        height: 0,
        borderLeft: "8px solid transparent",
        borderRight: "4px solid transparent",
        borderTop: `10px solid ${t.speechTail}`,
      }} />
    </div>
  );
}

// ─── Tag Pill ────────────────────────────────────────────────
function TagPill({ label, theme, onClick, selected }) {
  const t = THEMES[theme];
  return (
    <span
      onClick={onClick}
      style={{
        display: "inline-block",
        padding: "2px 8px",
        borderRadius: theme === "NEON" ? "2px" : "12px",
        background: selected ? t.accent1 : t.tagBg,
        color: selected ? (theme === "NEON" ? "#000" : t.tagText) : t.tagText,
        border: `1px solid ${selected ? t.accent1 : t.panelBorder}`,
        fontSize: "10px",
        fontFamily: t.bodyFont,
        fontWeight: selected ? "700" : "400",
        cursor: onClick ? "pointer" : "default",
        margin: "2px",
        letterSpacing: "0.5px",
        transition: "all 0.15s",
      }}
    >
      {label}
    </span>
  );
}

// ─── Status Badge ────────────────────────────────────────────
function StatusBadge({ status, theme }) {
  const t = THEMES[theme];
  const color = t.statusColors[status];
  return (
    <span style={{
      padding: "3px 10px",
      background: theme === "NEON" ? `${color}22` : color,
      color: theme === "NEON"
        ? color
        : readable(theme === "RETRO" && status === "TESTED" ? "#1a1a1a" : "#fff", color),
      border: `1.5px solid ${color}`,
      borderRadius: theme === "NEON" ? "2px" : "4px",
      fontSize: "10px",
      fontFamily: t.bodyFont,
      fontWeight: "700",
      letterSpacing: "1px",
      textTransform: "uppercase",
    }}>
      {STATUS_LABELS[status]}
    </span>
  );
}

// ─── Comic Panel (Entry Card) ─────────────────────────────────
function ComicPanel({ entry, theme, onEdit, onDelete, onVerify }) {
  const t = THEMES[theme];
  const [expanded, setExpanded] = useState(false);
  const [verify, setVerify] = useState("idle");
  const ev = parseEval(entry);

  async function runVerify() {
    if (!onVerify) return;
    setVerify("checking");
    try {
      const result = await onVerify(entry);
      setVerify(result);
    } catch {
      setVerify("error");
    }
  }

  const verifyText = {
    idle: "",
    checking: "Checking…",
    verified: "✓ Verified",
    tampered: "✗ Tampered",
    unsealed: "Unsealed",
    error: "Verify failed",
  }[verify];

  return (
    <div style={{
      background: t.panelBg,
      border: `3px solid ${t.panelBorder}`,
      borderRadius: t.cornerStyle,
      boxShadow: t.panelShadow,
      padding: "0",
      position: "relative",
      overflow: "hidden",
      transition: "box-shadow 0.2s",
      ...(t.halftone ? {
        backgroundImage: `radial-gradient(circle, ${t.panelBorder}18 1px, transparent 1px)`,
        backgroundSize: "8px 8px",
      } : {}),
    }}>
      {/* Scanline overlay for neon */}
      {t.scanlines && (
        <div style={{
          position: "absolute", inset: 0, pointerEvents: "none", zIndex: 0,
          backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.15) 2px, rgba(0,0,0,0.15) 4px)",
        }} />
      )}

      {/* Panel header bar */}
      <div style={{
        background: theme === "NEON" ? `${t.accent1}18` : t.accent1,
        borderBottom: `3px solid ${t.panelBorder}`,
        padding: "8px 12px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        position: "relative",
        zIndex: 1,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "16px" }}>{TOOL_ICONS[entry.tool]}</span>
          <span style={{
            fontFamily: t.headerFont,
            fontSize: theme === "NEON" ? "13px" : "15px",
            // header bar is accent1 in RETRO/MANGA (dark), so text must be tagText
            color: theme === "NEON" ? t.accent1 : readable(t.tagText, t.accent1),
            fontWeight: "900",
            letterSpacing: theme === "NEON" ? "2px" : "1px",
            textTransform: "uppercase",
          }}>
            {entry.title}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          {entry.qualityScore != null && (
            <span
              title={`Quality score ${ev.score}/100`}
              style={{
                fontFamily: t.bodyFont,
                fontSize: "10px",
                fontWeight: "700",
                color: t.accent3,
                border: `1px solid ${t.accent3}`,
                borderRadius: "3px",
                padding: "2px 6px",
              }}
            >
              {ev.score}
            </span>
          )}
          <StatusBadge status={entry.status} theme={theme} />
        </div>
      </div>

      <div style={{ padding: "12px 14px", position: "relative", zIndex: 1 }}>
        {/* Speech bubble for prompt */}
        <div style={{ marginBottom: "10px" }}>
          <div style={{
            fontSize: "9px",
            fontFamily: t.bodyFont,
            color: t.textMuted,
            letterSpacing: "1.5px",
            textTransform: "uppercase",
            marginBottom: "4px",
          }}>PROMPT</div>
          <SpeechBubble
            text={entry.prompt.length > 120 && !expanded
              ? entry.prompt.slice(0, 120) + "…"
              : entry.prompt}
            theme={theme}
          />
        </div>

        {/* Output */}
        {entry.output && (
          <div style={{ marginBottom: "10px" }}>
            <div style={{
              fontSize: "9px", fontFamily: t.bodyFont, color: t.textMuted,
              letterSpacing: "1.5px", textTransform: "uppercase", marginBottom: "4px",
            }}>OUTPUT / RESULT</div>
            <div style={{
              background: theme === "NEON" ? "#0a1a0a" : (theme === "RETRO" ? "#f0f8e8" : "#f8f8f8"),
              border: `1.5px solid ${t.panelBorder}`,
              borderRadius: "4px",
              padding: "8px 10px",
              fontFamily: t.bodyFont,
              fontSize: "11px",
              color: t.text,
              lineHeight: 1.6,
              maxHeight: expanded ? "none" : "60px",
              overflow: "hidden",
            }}>
              {entry.output}
            </div>
          </div>
        )}

        {/* Tags */}
        {entry.tags?.length > 0 && (
          <div style={{ marginBottom: "10px" }}>
            {entry.tags.map(tag => (
              <TagPill key={tag} label={tag} theme={theme} />
            ))}
          </div>
        )}

        {/* Meta footer */}
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: `1px solid ${t.panelBorder}40`,
          paddingTop: "8px",
          gap: "8px",
          flexWrap: "wrap",
        }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <span style={{ fontFamily: t.bodyFont, fontSize: "9px", color: t.textMuted }}>
              {entry.tool} · {formatDate(entry.createdAt)}
            </span>
            <span style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: "8px",
              color: theme === "NEON" ? t.accent3 : t.textMuted,
              opacity: 0.7,
            }}>
              {entry.seq != null ? `#${entry.seq} · ` : ""}
              {entry.provenanceHash
                ? String(entry.provenanceHash).slice(0, 22) + "…"
                : "unsealed"}
            </span>
            {verifyText && (
              <span
                style={{
                  fontFamily: t.bodyFont,
                  fontSize: "8px",
                  fontWeight: "700",
                  color:
                    verify === "verified"
                      ? "#00c07a"
                      : verify === "checking"
                        ? t.textMuted
                        : t.accent2,
                }}
              >
                {verifyText}
              </span>
            )}
          </div>
          <div style={{ display: "flex", gap: "6px" }}>
            <button
              onClick={runVerify}
              disabled={verify === "checking"}
              style={{
                background: "transparent",
                border: `1px solid ${t.accent1}`,
                color: t.accent1,
                borderRadius: "3px",
                padding: "3px 8px",
                fontSize: "10px",
                fontFamily: t.bodyFont,
                cursor: verify === "checking" ? "wait" : "pointer",
              }}
            >
              Verify
            </button>
            <button
              onClick={() => setExpanded(!expanded)}
              style={{
                background: "transparent",
                border: `1px solid ${t.panelBorder}60`,
                color: t.textMuted,
                borderRadius: "3px",
                padding: "3px 8px",
                fontSize: "10px",
                fontFamily: t.bodyFont,
                cursor: "pointer",
              }}
            >
              {expanded ? "Collapse" : "Expand"}
            </button>
            <button
              onClick={() => onEdit(entry)}
              style={{
                background: "transparent",
                border: `1px solid ${t.accent3}`,
                color: t.accent3,
                borderRadius: "3px",
                padding: "3px 8px",
                fontSize: "10px",
                fontFamily: t.bodyFont,
                cursor: "pointer",
              }}
            >
              Edit
            </button>
            <button
              onClick={() => onDelete(entry.id)}
              style={{
                background: "transparent",
                border: `1px solid ${t.accent2}`,
                color: t.accent2,
                borderRadius: "3px",
                padding: "3px 8px",
                fontSize: "10px",
                fontFamily: t.bodyFont,
                cursor: "pointer",
              }}
            >
              ✕
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Entry Form Modal ─────────────────────────────────────────
function EntryForm({ theme, onSave, onClose, editEntry = null, aiLoading, onAIAssist, saveError, saving }) {
  const t = THEMES[theme];
  const [form, setForm] = useState(editEntry || {
    title: "", prompt: "", output: "", tool: "CLAUDE", status: "IN_PROGRESS",
    tags: [], modelVersion: "", context: "",
  });
  const [aiError, setAiError] = useState("");

  let evalPreview = null;
  if (form.evalJson) {
    try {
      evalPreview = JSON.parse(form.evalJson);
    } catch {
      evalPreview = null;
    }
  }

  const toggle = (tag) => {
    setForm(f => ({
      ...f,
      tags: f.tags.includes(tag) ? f.tags.filter(x => x !== tag) : [...f.tags, tag],
    }));
  };

  const inputStyle = {
    width: "100%",
    background: theme === "NEON" ? "#070712" : "#fff",
    border: `2px solid ${t.panelBorder}`,
    borderRadius: t.cornerStyle || "4px",
    color: t.text,
    fontFamily: t.bodyFont,
    fontSize: "12px",
    padding: "8px 10px",
    boxSizing: "border-box",
    outline: "none",
  };

  const labelStyle = {
    display: "block",
    fontFamily: t.headerFont,
    fontSize: theme === "NEON" ? "11px" : "12px",
    color: t.accent1,
    letterSpacing: "1.5px",
    textTransform: "uppercase",
    marginBottom: "4px",
    marginTop: "12px",
  };

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.8)",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000,
    }}>
      <div style={{
        background: t.panelBg,
        border: `3px solid ${t.panelBorder}`,
        borderRadius: t.cornerStyle,
        boxShadow: t.panelShadow,
        width: "min(680px, 95vw)",
        maxHeight: "90vh",
        overflow: "auto",
        padding: "24px",
      }}>
        <div style={{
          fontFamily: t.headerFont,
          fontSize: theme === "NEON" ? "18px" : "22px",
          color: t.accent1,
          letterSpacing: theme === "NEON" ? "4px" : "2px",
          textTransform: "uppercase",
          marginBottom: "16px",
          borderBottom: `2px solid ${t.panelBorder}`,
          paddingBottom: "12px",
        }}>
          {editEntry ? "✏️ Edit Panel" : "✚ New Playbook Entry"}
        </div>

        <label style={labelStyle}>Title</label>
        <input style={inputStyle} value={form.title}
          onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
          placeholder="What did you figure out?" />

        <label style={labelStyle}>Prompt / Use Case</label>
        <textarea style={{ ...inputStyle, minHeight: "80px", resize: "vertical" }}
          value={form.prompt}
          onChange={e => setForm(f => ({ ...f, prompt: e.target.value }))}
          placeholder="The exact prompt or use case that worked..." />

        {/* AI Assist button */}
        <button
          onClick={() => {
            setAiError("");
            onAIAssist(form, (suggestion) => {
              if (suggestion?.error) {
                setAiError(suggestion.error);
                return;
              }
              setForm(f => ({
                ...f,
                output: suggestion.output || f.output,
                tags: Array.isArray(suggestion.tags) && suggestion.tags.length ? suggestion.tags : f.tags,
                modelVersion: suggestion.modelVersion || f.modelVersion,
                status: suggestion.status || f.status,
                improvedPrompt: suggestion.improvedPrompt || f.improvedPrompt || "",
                evalJson: suggestion.eval
                  ? JSON.stringify({ ...suggestion.eval, source: "ai", at: new Date().toISOString() })
                  : f.evalJson,
                evalSource: suggestion.eval ? "ai" : f.evalSource,
              }));
            });
          }}
          disabled={aiLoading || !form.prompt}
          style={{
            marginTop: "8px",
            background: theme === "NEON" ? `${t.accent1}22` : t.accent3,
            border: `1.5px solid ${t.accent1}`,
            color: theme === "NEON" ? t.accent1 : (theme === "RETRO" ? "#1a1a1a" : t.text),
            borderRadius: t.cornerStyle || "4px",
            padding: "6px 14px",
            fontSize: "11px",
            fontFamily: t.bodyFont,
            cursor: "pointer",
            fontWeight: "700",
            letterSpacing: "1px",
            opacity: (!form.prompt || aiLoading) ? 0.5 : 1,
          }}
        >
          {aiLoading ? "🤖 AI thinking…" : "🤖 AI: Enrich + Prompt Review + Eval"}
        </button>
        {aiError && (
          <div style={{ marginTop: "6px", fontFamily: t.bodyFont, fontSize: "10px", color: t.accent2 }}>
            {aiError}
          </div>
        )}

        {form.improvedPrompt && (
          <div style={{
            marginTop: "10px",
            border: `1.5px solid ${t.accent3}`,
            borderRadius: t.cornerStyle || "4px",
            padding: "10px 12px",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "6px", flexWrap: "wrap" }}>
              <span style={{ fontFamily: t.bodyFont, fontSize: "9px", letterSpacing: "1.5px", color: t.accent3, textTransform: "uppercase" }}>
                AI prompt review
              </span>
              <button
                type="button"
                onClick={() => setForm(f => ({ ...f, prompt: f.improvedPrompt }))}
                style={{
                  background: "transparent",
                  border: `1px solid ${t.accent1}`,
                  color: t.accent1,
                  borderRadius: "3px",
                  padding: "3px 8px",
                  fontSize: "10px",
                  fontFamily: t.bodyFont,
                  cursor: "pointer",
                }}
              >
                Use improved prompt
              </button>
            </div>
            <div style={{ fontFamily: t.bodyFont, fontSize: "11px", color: t.text, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>
              {form.improvedPrompt}
            </div>
          </div>
        )}

        {evalPreview && (
          <div style={{ marginTop: "8px", fontFamily: t.bodyFont, fontSize: "10px", color: t.textMuted }}>
            AI quality score:{" "}
            <strong style={{ color: t.accent1 }}>{evalPreview.score}/100</strong>
            {evalPreview.summary ? ` — ${evalPreview.summary}` : ""}
          </div>
        )}

        <label style={labelStyle}>Output / Result</label>
        <textarea style={{ ...inputStyle, minHeight: "70px", resize: "vertical" }}
          value={form.output}
          onChange={e => setForm(f => ({ ...f, output: e.target.value }))}
          placeholder="What it produced, or why it was effective..." />

        <label style={labelStyle}>Tool</label>
        <select style={inputStyle} value={form.tool}
          onChange={e => setForm(f => ({ ...f, tool: e.target.value }))}>
          {TOOLS.map(t => <option key={t}>{t}</option>)}
        </select>

        <label style={labelStyle}>Model Version</label>
        <input style={inputStyle} value={form.modelVersion}
          onChange={e => setForm(f => ({ ...f, modelVersion: e.target.value }))}
          placeholder="e.g. claude-sonnet-4-6, gpt-4o, gemini-2.5-pro" />

        <label style={labelStyle}>Status</label>
        <select style={inputStyle} value={form.status}
          onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
          {STATUSES.map(s => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>

        <label style={labelStyle}>Tags</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "2px", marginBottom: "8px" }}>
          {TAGS.map(tag => (
            <TagPill key={tag} label={tag} theme={theme}
              selected={form.tags.includes(tag)}
              onClick={() => toggle(tag)} />
          ))}
        </div>

        <label style={labelStyle}>Context / Notes</label>
        <textarea style={{ ...inputStyle, minHeight: "50px", resize: "vertical" }}
          value={form.context}
          onChange={e => setForm(f => ({ ...f, context: e.target.value }))}
          placeholder="Setup notes, constraints, background..." />

        {saveError && (
          <div style={{
            marginTop: "16px",
            padding: "10px 12px",
            border: `2px solid ${t.accent2}`,
            background: theme === "NEON" ? "#2a0a0a" : "#fff0f0",
            color: theme === "NEON" ? "#ff9a9a" : "#8b0000",
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: "11px",
            lineHeight: 1.5,
            wordBreak: "break-word",
          }}>
            <strong>SAVE FAILED:</strong> {saveError}
          </div>
        )}

        <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
          <button
            disabled={saving}
            onClick={() => onSave(form)}
            style={{
              flex: 1,
              background: t.accent1,
              border: `2px solid ${t.panelBorder}`,
              color: theme === "NEON" ? "#000" : "#fff",
              borderRadius: t.cornerStyle || "4px",
              padding: "10px",
              fontSize: "13px",
              fontFamily: t.headerFont,
              letterSpacing: "2px",
              textTransform: "uppercase",
              cursor: "pointer",
              fontWeight: "700",
            }}
          >
            {saving ? "Saving…" : (editEntry ? "Update Panel" : "Add to Playbook")}
          </button>
          <button
            onClick={onClose}
            style={{
              flex: 0,
              background: "transparent",
              border: `2px solid ${t.accent2}`,
              color: t.accent2,
              borderRadius: t.cornerStyle || "4px",
              padding: "10px 20px",
              fontSize: "13px",
              fontFamily: t.headerFont,
              letterSpacing: "2px",
              textTransform: "uppercase",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────
export default function App() {
  const { signOut, user } = useAuthenticator();
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem("playbook_theme");
    return saved && THEMES[saved] ? saved : "NEON";
  });
  const [entries, setEntries] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editEntry, setEditEntry] = useState(null);
  const [filterTool, setFilterTool] = useState("ALL");
  const [filterTag, setFilterTag] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [aiLoading, setAiLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("PLAYBOOK");
  const [deepScanId, setDeepScanId] = useState(null);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [subError, setSubError] = useState("");

  const t = THEMES[theme];

  // Solid colour actually painted behind the navbar controls (the NEON
  // masthead is a translucent accent tint over the page background).
  const mastheadBg = theme === "NEON"
    ? blend(t.accent1, t.bg, 0.08)
    : (theme === "RETRO" ? t.accent1 : t.panelBg);

  useEffect(() => {
    const sub = client.models.PlaybookEntry.observeQuery().subscribe({
      next: ({ items }) => {
        setEntries(
          [...items].sort((a, b) =>
            String(b.createdAt || "").localeCompare(String(a.createdAt || "")),
          ),
        );
        setLoading(false);
        setSubError("");
      },
      error: (e) => {
        console.error("[PlaybookEntry.observeQuery] failed", e);
        setSubError(e?.message || "Subscription failed — cannot load panels.");
        setLoading(false);
      },
    });
    return () => sub.unsubscribe();
  }, []);

  function saveTheme(th) {
    setTheme(th);
    localStorage.setItem("playbook_theme", th);
  }

  // ── AI Assist (server-side Lambda → OpenRouter free models) ──
  async function handleAIAssist(form, callback) {
    setAiLoading(true);
    try {
      const res = await client.queries.enrichEntry({
        prompt: form.prompt,
        title: form.title || "",
        tool: form.tool || "OTHER",
        allowedTags: TAGS,
      });
      let data = res?.data;
      if (typeof data === "string") {
        try { data = JSON.parse(data); } catch { data = null; }
      }
      if (res?.errors?.length) callback({ error: res.errors[0].message });
      else if (!data || data.error) callback({ error: data?.error || "AI assist failed." });
      else callback(data);
    } catch (e) {
      callback({ error: e?.message || "AI assist failed." });
    }
    setAiLoading(false);
  }

  async function sealProvenance(entry) {
    const res = await client.queries.sealEntry({
      payload: canonicalPayload(entry),
      prevHash: entry.prevHash || "",
    });
    return res?.data || "";
  }

  async function handleVerify(entry) {
    if (!entry.provenanceHash || !entry.provenanceAlgo) return "unsealed";
    try {
      const expected = await sealProvenance(entry);
      if (!expected) return "error";
      return expected === entry.provenanceHash ? "verified" : "tampered";
    } catch {
      return "error";
    }
  }

  async function handleDeepScan(entry) {
    setDeepScanId(entry.id);
    try {
      const res = await client.queries.enrichEntry({
        prompt: entry.prompt,
        title: entry.title || "",
        tool: entry.tool || "OTHER",
        allowedTags: TAGS,
      });
      let data = res?.data;
      if (typeof data === "string") {
        try { data = JSON.parse(data); } catch { data = null; }
      }
      if (data && !data.error && data.eval) {
        const at = new Date().toISOString();
        const evalObj = { ...data.eval, source: "ai", at, improvedPrompt: data.improvedPrompt || "" };
        await client.models.PlaybookEntry.update({
          id: entry.id,
          qualityScore: Math.max(0, Math.min(100, Math.round(Number(evalObj.score) || 0))),
          evalJson: JSON.stringify(evalObj),
          evalSource: "ai",
          evalAt: at,
        });
      }
    } catch (e) {
      console.error("Deep scan failed", e);
    }
    setDeepScanId(null);
  }

  async function handleSave(form) {
    if (!form.title || !form.prompt) {
      setSaveError("Title and Prompt are required.");
      return;
    }
    setSaveError("");
    setSaving(true);
    const now = new Date().toISOString();

    let seq;
    let prevHash;
    if (editEntry) {
      seq = Number.isFinite(Number(editEntry.seq)) ? Number(editEntry.seq) : 1;
      prevHash = editEntry.prevHash || "";
    } else {
      const top = entries.reduce(
        (best, e) => (Number(e.seq || 0) > Number(best?.seq || 0) ? e : best),
        null,
      );
      seq = Number(top?.seq || 0) + 1;
      prevHash = top?.provenanceHash || "GENESIS";
    }

    let evalObj = heuristicEval({ ...form, seq, prevHash });
    let evalSource = "heuristic";
    if (form.evalSource === "ai" && form.evalJson) {
      try {
        const parsed = JSON.parse(form.evalJson);
        if (parsed && parsed.dimensions) {
          evalObj = { ...parsed, source: "ai" };
          evalSource = "ai";
        }
      } catch {
        // keep heuristic
      }
    }
    const qualityScore = Math.max(0, Math.min(100, Math.round(Number(evalObj.score) || 0)));
    const evalJson = JSON.stringify({ ...evalObj, score: qualityScore, at: now });

    const content = {
      title: form.title,
      prompt: form.prompt,
      output: form.output || "",
      tool: form.tool,
      status: form.status,
      tags: form.tags || [],
      modelVersion: form.modelVersion || "",
      context: form.context || "",
      seq,
      prevHash,
    };

    let provenanceHash = "";
    try {
      provenanceHash = await sealProvenance(content);
    } catch (e) {
      console.error("Provenance seal failed", e);
    }

    const dbPayload = {
      ...content,
      provenanceHash: provenanceHash || null,
      provenanceAlgo: "hmac-sha256-chain-v1",
      qualityScore,
      evalJson,
      evalSource,
      evalAt: now,
    };

    // NOTE: Amplify Data returns { data, errors } instead of throwing, so a
    // rejected mutation would otherwise fail completely silently.
    try {
      const res = editEntry
        ? await client.models.PlaybookEntry.update({ id: editEntry.id, ...dbPayload })
        : await client.models.PlaybookEntry.create(dbPayload);
      if (res?.errors?.length) {
        console.error("[PlaybookEntry mutation] AppSync errors", res.errors, res.data);
        setSaveError(res.errors.map((e) => e.message).join(" · "));
        return;
      }
      if (!res?.data) {
        console.error("[PlaybookEntry mutation] empty response", res);
        setSaveError("Server returned no data. Check that you are signed in and the API is deployed.");
        return;
      }
      setShowForm(false);
      setEditEntry(null);
    } catch (e) {
      console.error("[PlaybookEntry mutation] network/transport error", e);
      setSaveError(e?.message || "Network error while saving.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    try {
      const res = await client.models.PlaybookEntry.delete({ id });
      if (res?.errors?.length) {
        console.error("[PlaybookEntry.delete] AppSync errors", res.errors);
        setSubError(res.errors.map((e) => e.message).join(" · "));
      }
    } catch (e) {
      console.error("[PlaybookEntry.delete] failed", e);
      setSubError(e?.message || "Delete failed.");
    }
  }

  function handleEdit(entry) {
    setEditEntry(entry);
    setShowForm(true);
  }

  // ── Filter ──────────────────────────────────────────────────
  const filtered = entries.filter(e => {
    if (filterTool !== "ALL" && e.tool !== filterTool) return false;
    if (filterStatus !== "ALL" && e.status !== filterStatus) return false;
    if (filterTag !== "ALL" && !e.tags?.includes(filterTag)) return false;
    return true;
  });

  // ── Stats ───────────────────────────────────────────────────
  const stats = {
    total: entries.length,
    proven: entries.filter(e => e.status === "PROVEN").length,
    tools: [...new Set(entries.map(e => e.tool))].length,
    tags: [...new Set(entries.flatMap(e => e.tags || []))].length,
  };

  if (loading) {
    return (
      <div style={{ background: "#080810", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontFamily: "'Orbitron', monospace", color: "#00ff9d", fontSize: "14px", letterSpacing: "4px" }}>
          INITIALIZING PLAYBOOK…
        </span>
      </div>
    );
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Bangers&family=JetBrains+Mono:wght@400;700&family=Comic+Neue:wght@400;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: ${t.bg}; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: ${t.bg}; }
        ::-webkit-scrollbar-thumb { background: ${t.accent1}66; border-radius: 3px; }
        select option { background: ${t.panelBg}; color: ${t.text}; }
      `}</style>

      <div style={{ background: t.bg, minHeight: "100vh", padding: "0 0 40px 0", transition: "background 0.3s" }}>

        {/* ── Masthead ─────────────────────────────────────── */}
        <div style={{
          borderBottom: `3px solid ${t.panelBorder}`,
          background: theme === "NEON" ? `${t.accent1}08` : (theme === "RETRO" ? t.accent1 : t.panelBg),
          padding: "16px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "12px",
          position: "sticky",
          top: 0,
          zIndex: 100,
        }}>
          <div>
            <div style={{
              fontFamily: t.headerFont,
              fontSize: "clamp(18px, 4vw, 28px)",
              color: theme === "NEON" ? t.accent1 : (theme === "RETRO" ? "#fff" : t.text),
              letterSpacing: theme === "NEON" ? "6px" : "3px",
              textTransform: "uppercase",
              lineHeight: 1,
            }}>
              ⚡ Gen AI Playbook
            </div>
            <div style={{
              fontFamily: t.bodyFont,
              fontSize: "10px",
              color: theme === "NEON" ? t.accent3 : (theme === "RETRO" ? "#ffffffaa" : t.textMuted),
              letterSpacing: "2px",
              marginTop: "3px",
            }}>
              Prompts · Use Cases · Provenance · Proof of Work
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {/* Theme toggle */}
            {["NEON", "RETRO", "MANGA"].map(th => {
              const pal = THEMES[th];
              const active = theme === th;
              // Inactive chips are transparent over the navbar, so their label
              // and border must be readable on *this* theme's masthead, not
              // just tinted with the target theme's accent.
              const chipFg = active
                ? (th === "NEON" ? "#000" : "#fff")
                : readable(pal.accent1, mastheadBg);
              return (
              <button
                key={th}
                onClick={() => saveTheme(th)}
                style={{
                  background: active ? pal.accent1 : "transparent",
                  border: `2px solid ${active ? pal.accent1 : chipFg}`,
                  color: chipFg,
                  borderRadius: "3px",
                  padding: "5px 10px",
                  fontSize: "10px",
                  fontFamily: t.bodyFont,
                  fontWeight: "700",
                  letterSpacing: "1.5px",
                  cursor: "pointer",
                  textTransform: "uppercase",
                }}
              >
                {pal.label}
              </button>
              );
            })}

            <button
              onClick={() => { setEditEntry(null); setShowForm(true); }}
              style={{
                background: t.accent1,
                border: `2px solid ${t.panelBorder}`,
                color: theme === "NEON" ? "#000" : "#fff",
                borderRadius: t.cornerStyle || "4px",
                padding: "7px 16px",
                fontSize: "12px",
                fontFamily: t.headerFont,
                letterSpacing: "2px",
                textTransform: "uppercase",
                cursor: "pointer",
                fontWeight: "900",
              }}
            >
              + New Panel
            </button>
            {subError && (
              <span style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: "10px",
                color: "#ff6b6b",
                maxWidth: "340px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }} title={subError}>
                ⚠ {subError}
              </span>
            )}
            <button
              onClick={signOut}
              style={{
                background: "transparent",
                border: `2px solid ${t.accent2}`,
                color: t.accent2,
                borderRadius: t.cornerStyle || "4px",
                padding: "7px 12px",
                fontSize: "10px",
                fontFamily: t.bodyFont,
                letterSpacing: "1px",
                textTransform: "uppercase",
                cursor: "pointer",
                fontWeight: "700",
              }}
            >
              Sign out
            </button>
          </div>
        </div>

        <div style={{ maxWidth: "1200px", margin: "0 auto", padding: "20px 20px 0" }}>

          {/* ── Tabs ───────────────────────────────────────── */}
          <div style={{ display: "flex", gap: "8px", marginBottom: "18px", flexWrap: "wrap" }}>
            {[
              { id: "PLAYBOOK", label: "Playbook" },
              { id: "EVALS", label: "Evals" },
              { id: "AGITA", label: "AGI-ta" },
            ].map(item => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                style={{
                  background: tab === item.id ? t.accent1 : "transparent",
                  border: `2px solid ${t.accent1}`,
                  color: tab === item.id ? (theme === "NEON" ? "#000" : "#fff") : t.accent1,
                  borderRadius: t.cornerStyle || "4px",
                  padding: "8px 16px",
                  fontSize: "11px",
                  fontFamily: t.headerFont,
                  letterSpacing: "2px",
                  textTransform: "uppercase",
                  cursor: "pointer",
                  fontWeight: "700",
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === "PLAYBOOK" && (
            <>
          {/* ── Stats bar ──────────────────────────────────── */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: "10px",
            marginBottom: "20px",
          }}>
            {[
              { label: "Total Entries", value: stats.total, color: t.accent1 },
              { label: "Proven", value: stats.proven, color: t.statusColors?.PROVEN || t.accent1 },
              { label: "Tools Used", value: stats.tools, color: t.accent3 },
              { label: "Tag Types", value: stats.tags, color: t.accent2 },
            ].map(stat => (
              <div key={stat.label} style={{
                background: t.panelBg,
                border: `2px solid ${stat.color}`,
                borderRadius: t.cornerStyle,
                padding: "10px 14px",
                boxShadow: theme === "NEON" ? `0 0 12px ${stat.color}22` : t.panelShadow,
              }}>
                <div style={{
                  fontFamily: t.headerFont,
                  fontSize: "clamp(20px, 4vw, 28px)",
                  color: stat.color,
                  lineHeight: 1,
                }}>{stat.value}</div>
                <div style={{
                  fontFamily: t.bodyFont,
                  fontSize: "9px",
                  color: t.textMuted,
                  letterSpacing: "1.5px",
                  textTransform: "uppercase",
                  marginTop: "2px",
                }}>{stat.label}</div>
              </div>
            ))}
          </div>

          {/* ── Filters ────────────────────────────────────── */}
          <div style={{
            display: "flex",
            gap: "8px",
            flexWrap: "wrap",
            marginBottom: "20px",
            alignItems: "center",
          }}>
            <span style={{ fontFamily: t.bodyFont, fontSize: "10px", color: t.textMuted, letterSpacing: "1px", textTransform: "uppercase" }}>Filter:</span>
            {[
              { label: "Tool", value: filterTool, setter: setFilterTool, options: ["ALL", ...TOOLS] },
              { label: "Status", value: filterStatus, setter: setFilterStatus, options: ["ALL", ...STATUSES] },
              { label: "Tag", value: filterTag, setter: setFilterTag, options: ["ALL", ...TAGS] },
            ].map(f => (
              <select
                key={f.label}
                value={f.value}
                onChange={e => f.setter(e.target.value)}
                style={{
                  background: t.panelBg,
                  border: `1.5px solid ${t.panelBorder}`,
                  color: t.text,
                  fontFamily: t.bodyFont,
                  fontSize: "10px",
                  padding: "5px 8px",
                  borderRadius: t.cornerStyle || "4px",
                  cursor: "pointer",
                  outline: "none",
                }}
              >
                {f.options.map(o => (
                  <option key={o} value={o}>
                    {o === "ALL" ? `All ${f.label}s` : STATUS_LABELS[o] || o}
                  </option>
                ))}
              </select>
            ))}
            <span style={{
              fontFamily: t.bodyFont,
              fontSize: "9px",
              color: t.textMuted,
              marginLeft: "4px",
            }}>
              {filtered.length} of {entries.length} panels
            </span>
          </div>

          {/* ── Comic Panel Grid ───────────────────────────── */}
          {filtered.length === 0 ? (
            <div style={{
              textAlign: "center",
              padding: "60px 20px",
              border: `2px dashed ${t.panelBorder}`,
              borderRadius: t.cornerStyle,
              background: t.panelBg,
            }}>
              <div style={{
                fontFamily: t.headerFont,
                fontSize: "24px",
                color: t.accent1,
                letterSpacing: "3px",
                marginBottom: "12px",
              }}>
                {entries.length === 0 ? "EMPTY PLAYBOOK" : "NO MATCHING PANELS"}
              </div>
              <div style={{ fontFamily: t.bodyFont, fontSize: "12px", color: t.textMuted }}>
                {entries.length === 0
                  ? "Add your first use case, prompt, or experiment. Every panel is proof of work."
                  : "Adjust your filters to see entries."}
              </div>
              {entries.length === 0 && (
                <button
                  onClick={() => { setEditEntry(null); setShowForm(true); }}
                  style={{
                    marginTop: "20px",
                    background: t.accent1,
                    border: "none",
                    color: theme === "NEON" ? "#000" : "#fff",
                    padding: "10px 24px",
                    fontFamily: t.headerFont,
                    fontSize: "14px",
                    letterSpacing: "3px",
                    textTransform: "uppercase",
                    cursor: "pointer",
                    borderRadius: t.cornerStyle || "4px",
                  }}
                >
                  ✚ Create First Panel
                </button>
              )}
            </div>
          ) : (
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
              gap: "16px",
            }}>
              {filtered.map(entry => (
                <ComicPanel
                  key={entry.id}
                  entry={entry}
                  theme={theme}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  onVerify={handleVerify}
                />
              ))}
            </div>
          )}

          {/* ── Footer provenance ──────────────────────────── */}
          {entries.length > 0 && (
            <div style={{
              marginTop: "30px",
              padding: "12px 16px",
              border: `1px solid ${t.panelBorder}40`,
              borderRadius: t.cornerStyle,
              background: t.panelBg,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "8px",
            }}>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "9px", color: t.textMuted, letterSpacing: "1px" }}>
                PLAYBOOK_STORE · {entries.length} entries · {user?.signInDetails?.loginId || user?.username || "signed in"}
              </span>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "9px", color: t.accent3, letterSpacing: "1px" }}>
                Amplify Data · Cognito email auth · OpenRouter free AI · HMAC provenance
              </span>
            </div>
          )}
            </>
          )}

          {tab === "EVALS" && (
            <EvalsTab entries={entries} t={t} onDeepScan={handleDeepScan} deepScanId={deepScanId} />
          )}

          {tab === "AGITA" && <AgitaTab t={t} />}
        </div>
      </div>

      {/* ── Form Modal ─────────────────────────────────────── */}
      {showForm && (
        <EntryForm
          theme={theme}
          onSave={handleSave}
          onClose={() => { setShowForm(false); setEditEntry(null); }}
          editEntry={editEntry}
          aiLoading={aiLoading}
          onAIAssist={handleAIAssist}
          saveError={saveError}
          saving={saving}
        />
      )}
    </>
  );
}
