import { defineFunction, secret } from '@aws-amplify/backend';

/**
 * Calls OpenRouter's free tier to:
 *  - describe an entry's output
 *  - suggest tags / model version / status
 *  - review the prompt and propose an improved prompt
 *  - score the entry on a 6-dimension rubric (evals)
 */
export const enrichEntryFn = defineFunction({
  name: 'enrich-entry',
  entry: './handler.ts',
  timeoutSeconds: 60,
  memoryMB: 256,
  environment: {
    OPENROUTER_API_KEY: secret('OPENROUTER_API_KEY'),
    // Optional comma-separated override, e.g. "z-ai/glm-5.3:free,openrouter/free"
    OPENROUTER_MODELS: 'z-ai/glm-5.3:free,google/gemma-4-31b-it:free,nvidia/nemotron-3-ultra-550b-a55b:free,openrouter/free',
  },
});
