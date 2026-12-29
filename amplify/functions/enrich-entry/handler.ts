const DEFAULT_TAGS = [
  'RAG', 'EMBEDDINGS', 'FINE_TUNING', 'LLM_INFERENCE', 'PROMPT_ENGINEERING', 'AGENTS',
  'DEFI', 'ETHEREUM_AI', 'WEB3', 'SMART_CONTRACTS', 'TOKENOMICS',
  'PRODUCTIVITY', 'CODE_GEN', 'DATA_ANALYSIS', 'AUTOMATION',
  'PROVENANCE', 'PROOF_OF_WORK', 'TEST_DRIVEN', 'KV_OPTIMIZATION', 'AI_TUNING',
];

const SYSTEM_PROMPT = `You are the AI playbook assistant for a personal GenAI playbook.
You receive a use case / prompt written by a user, plus its title and tool.
Respond with ONLY a JSON object (no markdown, no backticks) with this exact shape:
{
  "output": "1-2 sentence description of what this use case produces and why it works",
  "tags": ["TAG1", "TAG2"],
  "modelVersion": "suggested model id if inferable, else empty string",
  "status": "IN_PROGRESS | TESTED | PROVEN",
  "improvedPrompt": "a sharper, more specific rewrite of the user's prompt. Keep their intent and constraints. If the prompt is already strong, return it lightly polished.",
  "eval": {
    "score": 0,
    "dimensions": {
      "clarity": 0,
      "specificity": 0,
      "context": 0,
      "modelUnderstanding": 0,
      "outputEffectiveness": 0,
      "readiness": 0
    },
    "grade": "strong | solid | needs-work",
    "summary": "one sentence on what works and what is missing",
    "strengths": ["..."],
    "gaps": ["..."],
    "nextSteps": ["..."]
  }
}
Rules:
- Each dimension and the overall score are integers from 0 to 100.
- Judge the prompt/spec as a reusable AI task: is it clear, specific, well-contextualised, does it give the model what it needs, does the output look useful, and is it ready to reuse or join a machine-readable pipeline?
- "grade" must match the score: strong >= 80, solid 55-79, needs-work < 55.
- "strengths", "gaps", "nextSteps" each have 1-3 short strings.
- "tags" must be chosen ONLY from the allowed tags list in the user message.
- Be concise.`;

function extractJson(text) {
  if (!text) return null;
  const cleaned = String(text).replace(/```json/gi, '').replace(/```/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

function toScore(value, fallback = 50) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function stringList(value, max = 3) {
  if (!Array.isArray(value)) return [];
  return value
    .map((x) => String(x || '').trim())
    .filter(Boolean)
    .slice(0, max);
}

function normalize(parsed, allowedTags, model) {
  const allowed = new Set(allowedTags);
  const rawTags = Array.isArray(parsed.tags) ? parsed.tags : [];
  const tags = rawTags
    .map((t) => String(t || '').trim().toUpperCase())
    .filter((t) => allowed.has(t))
    .slice(0, 8);

  const status = ['IN_PROGRESS', 'TESTED', 'PROVEN'].includes(parsed.status)
    ? parsed.status
    : 'IN_PROGRESS';

  const dims = parsed.eval && typeof parsed.eval === 'object' ? parsed.eval : {};
  const rawDims = dims.dimensions && typeof dims.dimensions === 'object' ? dims.dimensions : {};
  const dimensions = {
    clarity: toScore(rawDims.clarity),
    specificity: toScore(rawDims.specificity),
    context: toScore(rawDims.context),
    modelUnderstanding: toScore(rawDims.modelUnderstanding),
    outputEffectiveness: toScore(rawDims.outputEffectiveness),
    readiness: toScore(rawDims.readiness),
  };
  let score = toScore(dims.score);
  if (!Number.isFinite(Number(dims.score))) {
    score = Math.round(
      (dimensions.clarity +
        dimensions.specificity +
        dimensions.context +
        dimensions.modelUnderstanding +
        dimensions.outputEffectiveness +
        dimensions.readiness) / 6,
    );
  }
  const grade = score >= 80 ? 'strong' : score >= 55 ? 'solid' : 'needs-work';

  return {
    output: String(parsed.output || '').trim(),
    tags,
    modelVersion: String(parsed.modelVersion || '').trim(),
    status,
    improvedPrompt: String(parsed.improvedPrompt || '').trim(),
    eval: {
      score,
      dimensions,
      grade,
      summary: String(dims.summary || '').trim(),
      strengths: stringList(dims.strengths),
      gaps: stringList(dims.gaps),
      nextSteps: stringList(dims.nextSteps),
    },
    source: 'ai',
    model,
  };
}

export const handler = async (event) => {
  const args = event?.arguments || {};
  const prompt = String(args.prompt || '').trim();
  const title = String(args.title || '').trim();
  const tool = String(args.tool || 'OTHER').trim();

  if (!prompt) {
    return { error: 'A prompt or use case is required for AI assist.' };
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return {
      error:
        'AI is not configured yet. Set the OPENROUTER_API_KEY secret in Amplify and redeploy.',
    };
  }

  const allowedTags =
    Array.isArray(args.allowedTags) && args.allowedTags.length
      ? args.allowedTags.map((t) => String(t).toUpperCase())
      : DEFAULT_TAGS;

  const models = String(process.env.OPENROUTER_MODELS || '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  const modelList = models.length ? models : ['openrouter/free'];

  const userContent = [
    `Title: ${title || '(none yet)'}`,
    `Tool: ${tool}`,
    `Allowed tags: ${allowedTags.join(', ')}`,
    '',
    'Prompt / use case:',
    `"""${prompt}"""`,
  ].join('\n');

  let lastError = '';
  for (const model of modelList) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://gen-playbook-aws.amplifyapp.com',
          'X-Title': 'Gen AI Playbook',
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 1200,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userContent },
          ],
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        lastError = `${model}: HTTP ${res.status} ${body.slice(0, 200)}`;
        // 401/403 means the key itself is bad; trying other models will not help.
        if (res.status === 401 || res.status === 403) break;
        continue;
      }

      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content || '';
      const parsed = extractJson(text);
      if (!parsed) {
        lastError = `${model}: model returned non-JSON`;
        continue;
      }
      return normalize(parsed, allowedTags, model);
    } catch (err) {
      lastError = `${model}: ${String(err && err.message ? err.message : err)}`;
    }
  }

  return {
    error: `AI provider unavailable (free models are rate-limited at times). Try again shortly. Details: ${lastError.slice(0, 240)}`,
  };
};
