// Sticky-note field guide: AgentGita loop, AI Engineer Mindset, Software Factory, FDE.
// Sources: aihero.dev (The AI Engineer Mindset, Software Factories for Real Engineers)
// + Forward Deployed Engineer playbooks.

const NOTE_COLORS = {
  yellow: "#fff6a8",
  pink: "#ffd3e0",
  mint: "#c9f5d8",
  blue: "#d3e9ff",
  orange: "#ffe0b3",
  lilac: "#e6dcff",
};

function Sticky({ children, color = "yellow", rotate = 0, tape = true, wide = false, badge }) {
  return (
    <div
      style={{
        position: "relative",
        background: NOTE_COLORS[color] || NOTE_COLORS.yellow,
        color: "#1c2230",
        borderRadius: "3px",
        padding: "16px 15px 14px",
        transform: `rotate(${rotate}deg)`,
        boxShadow: "0 8px 18px rgba(0,0,0,0.28), 0 1px 0 rgba(255,255,255,0.4) inset",
        gridColumn: wide ? "1 / -1" : undefined,
        fontFamily: "'Comic Neue', 'JetBrains Mono', cursive, monospace",
      }}
    >
      {tape && (
        <div
          style={{
            position: "absolute",
            top: "-7px",
            left: "50%",
            transform: "translateX(-50%) rotate(-1.5deg)",
            width: "58px",
            height: "15px",
            background: "rgba(255,255,255,0.65)",
            borderLeft: "1px solid rgba(0,0,0,0.08)",
            borderRight: "1px solid rgba(0,0,0,0.08)",
            boxShadow: "0 1px 2px rgba(0,0,0,0.12)",
          }}
        />
      )}
      {badge && (
        <div
          style={{
            display: "inline-block",
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: "9px",
            fontWeight: "700",
            letterSpacing: "1px",
            textTransform: "uppercase",
            background: "rgba(28,34,48,0.85)",
            color: "#fff",
            padding: "2px 7px",
            borderRadius: "2px",
            marginBottom: "8px",
          }}
        >
          {badge}
        </div>
      )}
      {children}
    </div>
  );
}

function NoteTitle({ children }) {
  return (
    <div
      style={{
        fontFamily: "'Comic Neue', cursive",
        fontSize: "16px",
        fontWeight: "700",
        lineHeight: 1.2,
        marginBottom: "6px",
      }}
    >
      {children}
    </div>
  );
}

function NoteBody({ children }) {
  return (
    <div
      style={{
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: "11px",
        lineHeight: 1.55,
        color: "#2b3345",
      }}
    >
      {children}
    </div>
  );
}

function SectionHeader({ index, title, source, t }) {
  return (
    <div style={{ margin: "26px 0 16px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          flexWrap: "wrap",
          marginBottom: "4px",
        }}
      >
        <span
          style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: "10px",
            fontWeight: "700",
            letterSpacing: "2px",
            color: t.id === "NEON" ? "#080810" : "#fff",
            background: t.accent1,
            padding: "3px 8px",
            borderRadius: "2px",
          }}
        >
          {index}
        </span>
        <h2
          style={{
            fontFamily: t.headerFont,
            fontSize: "clamp(16px, 2.4vw, 22px)",
            letterSpacing: "2px",
            textTransform: "uppercase",
            color: t.accent1,
            margin: 0,
          }}
        >
          {title}
        </h2>
      </div>
      <div style={{ fontFamily: t.bodyFont, fontSize: "10px", color: t.textMuted, letterSpacing: "1px" }}>
        {source}
      </div>
    </div>
  );
}

function Grid({ children }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
        gap: "18px 16px",
        alignItems: "start",
      }}
    >
      {children}
    </div>
  );
}

const LOOP_STEPS = [
  {
    badge: "01 · grill-with-docs",
    color: "yellow",
    rotate: -1.2,
    title: "Don't build from fog",
    body: "Grill the idea against your docs and domain language. Build a shared glossary + ADRs so you and the agent mean the same thing.",
  },
  {
    badge: "02 · handoff → prototype",
    color: "pink",
    rotate: 1.1,
    title: "Test the uncertain part in a toy",
    body: "Take the riskiest unknown into a tiny prototype. Fake it honestly. Answer one question, then decide: throwaway or harden.",
  },
  {
    badge: "03 · to-spec",
    color: "blue",
    rotate: -0.8,
    title: "Write the spec",
    body: "Turn the grilled idea into a written spec the factory can build. Wayfinder: chart the map, grill, prototype risky bits, then spec.",
  },
  {
    badge: "04 · to-tickets",
    color: "mint",
    rotate: 0.9,
    title: "Slice big work",
    body: "Break the spec into small, reviewable tickets — one clean PR each. Small slices are how review stays fast and quality stays high.",
  },
  {
    badge: "05 · Sandcastle",
    color: "orange",
    rotate: -1.0,
    title: "AFK agents, somewhere safe",
    body: "Run autonomous agents in a sandbox: isolated builds, locked-down secrets and permissions. They report back when done or blocked.",
  },
  {
    badge: "06 · code-review + retro",
    color: "lilac",
    rotate: 1.0,
    title: "Each run teaches the next",
    body: "Automated checks + adversarial review are the brakes. Retro improves the system, not just the code. Then loop again.",
  },
];

const MINDSET_NOTES = [
  {
    color: "yellow",
    rotate: -1,
    title: "Probabilistic, not deterministic",
    body: "LLMs don't map inputs to guaranteed outputs. Design for evaluation from day one.",
  },
  {
    color: "pink",
    rotate: 1.2,
    title: "Vibes-Only Trough → Data-Driven Slope",
    body: "A demo working on a few examples is the start, not the end. Productionizing means leaving vibes for data.",
  },
  {
    color: "blue",
    rotate: -0.9,
    title: "Define measurable success criteria",
    body: "Not “good performance”. Concrete numbers: 92% agreement, 95% under 500ms, 90% of high-confidence predictions match judgment.",
  },
  {
    color: "mint",
    rotate: 1,
    title: "Data is your most valuable asset",
    body: "Every interaction is a data point: refine prompts, fine-tune, track success rates, spot edge cases.",
  },
  {
    color: "orange",
    rotate: -1.1,
    title: "Expect volatility",
    body: "Quality will swing as you experiment. Track it systematically — that is the game, not a bug.",
  },
  {
    color: "lilac",
    rotate: 0.8,
    title: "If you can't measure it, you can't improve it",
    body: "Start with simple thumbs up/down. Build a culture of continuous improvement on real user data.",
  },
];

const FACTORY_PARTS = [
  { name: "Agent", role: "The tactician", body: "The model + harness writing the code." },
  { name: "Team", role: "The strategists", body: "The humans who choose what matters and own outcomes." },
  { name: "Brakes", role: "Slow down to raise quality", body: "Automated checks, automated review, human review." },
  { name: "Knowledge", role: "The foundation", body: "Codebase design, tests, standards, ADRs, shared language." },
  { name: "Accelerators", role: "Speed it up", body: "Schedules and triggers that start agents on their own." },
  { name: "Infrastructure", role: "Let agents work AFK", body: "Data sources, sandboxes, scripts and permissions." },
];

const FDE_STEPS = [
  { step: "1", name: "Discover", body: "Shadow users. Find the real problem and the metric that proves it's solved — not the feature they asked for." },
  { step: "2", name: "Prototype", body: "Smallest vertical slice on one real example, this week. Throwaway is fine. Fake the sides that aren't the question." },
  { step: "3", name: "Integrate", body: "Connect to their real systems: auth, data, APIs. This is where POCs die." },
  { step: "4", name: "Deploy", body: "Ship where they actually work: their cloud, VPC, on-prem or air-gapped." },
  { step: "5", name: "Demo", body: "Tell a story with their data. End on the “so what”." },
  { step: "6", name: "Harden", body: "Errors, retries, monitoring, a runbook. Turn the POC into a real system." },
  { step: "7", name: "Hand off", body: "Enable their team so you don't own it forever." },
];

const FDE_NOTES = [
  {
    color: "yellow",
    rotate: -1,
    title: "Insertion: first 72 hours",
    body: "Sit with the people who do the work, not the people who manage them. Find where work actually happens and where it breaks.",
  },
  {
    color: "blue",
    rotate: 1,
    title: "Own the outcome, not tickets",
    body: "If the customer doesn't get value, the deployment didn't succeed. Full stop.",
  },
  {
    color: "pink",
    rotate: -0.7,
    title: "Buy information, then decide what survives",
    body: "A prototype answers one uncertainty. Record shortcuts. Decide throwaway vs harden from evidence, not sunk effort.",
  },
  {
    color: "mint",
    rotate: 0.9,
    title: "Doing things that don't scale, at scale",
    body: "Palantir's model: embedded discovery in the field, then productize the pattern so the next customer benefits.",
  },
  {
    color: "orange",
    rotate: -1.1,
    title: "The four traps",
    body: "Building in a vacuum · boiling the ocean · ignoring security early · forever-ownership. Every one is avoidable.",
  },
  {
    color: "lilac",
    rotate: 1.1,
    title: "AI-shaped deployments",
    body: "Retrieval over messy docs, one agent driving one workflow, evals as the acceptance test.",
  },
];

const FDE_ACTIONS = [
  "Shadow 2 real users before writing any code",
  "Write a discovery doc + one measurable success metric",
  "Ship a 1-week prototype on real data",
  "Wire real auth, data and APIs",
  "Demo with their data — end on the so-what",
  "Harden: errors, retries, monitoring, runbook",
  "Handoff plan so their team runs it without you",
];

export default function AgitaTab({ t }) {
  return (
    <div>
      {/* Quick recall strip */}
      <div
        style={{
          background: t.panelBg,
          border: `2px solid ${t.panelBorder}`,
          borderRadius: t.cornerStyle,
          padding: "12px 16px",
          marginBottom: "6px",
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: "11px",
          color: t.text,
          lineHeight: 1.7,
        }}
      >
        <span style={{ color: t.accent1, fontWeight: "700" }}>THE LOOP:</span>{" "}
        <span style={{ color: t.accent1 }}>/grill-with-docs</span> →{" "}
        <span style={{ color: t.accent2 }}>/handoff + prototype</span> →{" "}
        <span style={{ color: t.accent3 }}>/to-spec</span> →{" "}
        <span style={{ color: t.accent1 }}>/to-tickets</span> →{" "}
        <span style={{ color: t.accent2 }}>Sandcastle (AFK)</span> →{" "}
        <span style={{ color: t.accent3 }}>/code-review</span> →{" "}
        <span style={{ color: t.accent1 }}>/retro</span> → repeat
      </div>

      {/* Section 1: AgentGita loop */}
      <SectionHeader
        index="01"
        title="AgentGita · Full Loop, Start to Finish"
        source="step-by-step: grill-with-docs → handoff → to-tickets → Sandcastle → code-review → retro"
        t={t}
      />
      <Grid>
        {LOOP_STEPS.map((s) => (
          <Sticky key={s.badge} color={s.color} rotate={s.rotate} badge={s.badge}>
            <NoteTitle>{s.title}</NoteTitle>
            <NoteBody>{s.body}</NoteBody>
          </Sticky>
        ))}
        <Sticky color="mint" rotate={-0.6} wide tape={false}>
          <NoteTitle>Why it works</NoteTitle>
          <NoteBody>
            Planning happens before code, risky parts are tested in toys, work is sliced small,
            agents run in a safe sandbox, and every review or retro feeds knowledge back into the
            system. That's how each run makes the next one better instead of just producing more
            slop.
          </NoteBody>
        </Sticky>
      </Grid>

      {/* Section 2: AI Engineer Mindset */}
      <SectionHeader
        index="02"
        title="The AI Engineer Mindset"
        source="aihero.dev/the-ai-engineer-mindset — Matt Pocock"
        t={t}
      />
      <Grid>
        {MINDSET_NOTES.map((n) => (
          <Sticky key={n.title} color={n.color} rotate={n.rotate}>
            <NoteTitle>{n.title}</NoteTitle>
            <NoteBody>{n.body}</NoteBody>
          </Sticky>
        ))}
      </Grid>

      {/* Section 3: Software Factory */}
      <SectionHeader
        index="03"
        title="Software Factories for Real Engineers"
        source="aihero.dev/cohorts/software-factories-for-real-engineers — key ideas"
        t={t}
      />
      <Grid>
        <Sticky color="pink" rotate={-0.9} wide>
          <NoteTitle>Your role with vs. without a factory</NoteTitle>
          <NoteBody>
            Without: Bug Catcher · Babysitter · Brain Fry.
            <br />
            With: Strategic Thinker · Skillful Delegator · Real Engineer.
            <br />
            Quality, reliability and waste are engineering problems — so solve them like an engineer.
          </NoteBody>
        </Sticky>
        {FACTORY_PARTS.map((p, i) => (
          <Sticky
            key={p.name}
            color={["yellow", "mint", "blue", "lilac", "orange", "pink"][i]}
            rotate={i % 2 === 0 ? -0.9 : 0.9}
            badge={p.name}
          >
            <NoteTitle>{p.role}</NoteTitle>
            <NoteBody>{p.body}</NoteBody>
          </Sticky>
        ))}
        <Sticky color="yellow" rotate={1} wide>
          <NoteTitle>Start with brakes, not accelerators</NoteTitle>
          <NoteBody>
            Speed without quality is how you get heaps of slop. The best brakes are the old ones:
            codebase design, testing, guardrails, shared language, ADRs and specs.
            <br />
            <br />
            Three layers of safety: <strong>automated checks → automated review → human review</strong>.
            <br />
            Wayfinder: chart the map → grill → prototype risky parts → spec → tickets.
            <br />
            Retro every run; ratchet the standards so the codebase gets better over time.
          </NoteBody>
        </Sticky>
      </Grid>

      {/* Section 4: Forward Deployed Engineer */}
      <SectionHeader
        index="04"
        title="Forward Deployed Engineer (FDE)"
        source="Discover → Prototype → Integrate → Deploy → Demo → Harden → Handoff"
        t={t}
      />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: "10px",
          marginBottom: "18px",
        }}
      >
        {FDE_STEPS.map((s) => (
          <div
            key={s.name}
            style={{
              background: t.panelBg,
              border: `1.5px solid ${t.panelBorder}`,
              borderRadius: t.cornerStyle,
              padding: "10px 11px",
            }}
          >
            <div
              style={{
                fontFamily: t.headerFont,
                fontSize: "12px",
                color: t.accent1,
                letterSpacing: "1px",
                textTransform: "uppercase",
                marginBottom: "4px",
              }}
            >
              {s.step} · {s.name}
            </div>
            <div style={{ fontFamily: t.bodyFont, fontSize: "10px", color: t.textMuted, lineHeight: 1.5 }}>
              {s.body}
            </div>
          </div>
        ))}
      </div>
      <Grid>
        {FDE_NOTES.map((n) => (
          <Sticky key={n.title} color={n.color} rotate={n.rotate}>
            <NoteTitle>{n.title}</NoteTitle>
            <NoteBody>{n.body}</NoteBody>
          </Sticky>
        ))}
        <Sticky color="mint" rotate={-0.8} wide>
          <NoteTitle>FDE actions checklist</NoteTitle>
          <NoteBody>
            {FDE_ACTIONS.map((a) => (
              <div key={a} style={{ display: "flex", gap: "8px", marginBottom: "3px" }}>
                <span style={{ color: "#0a7a53", fontWeight: "700" }}>☐</span>
                <span>{a}</span>
              </div>
            ))}
          </NoteBody>
        </Sticky>
      </Grid>
    </div>
  );
}
