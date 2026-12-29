import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { enrichEntryFn } from '../functions/enrich-entry/resource';
import { sealEntryFn } from '../functions/seal-entry/resource';

const schema = a.schema({
  PlaybookEntry: a
    .model({
      title: a.string().required(),
      prompt: a.string().required(),
      output: a.string(),
      tool: a.enum(['CLAUDE', 'CHATGPT', 'GROK', 'GEMINI', 'CURSOR', 'OTHER']),
      status: a.enum(['IN_PROGRESS', 'TESTED', 'PROVEN']),
      tags: a.string().array(),
      modelVersion: a.string(),
      context: a.string(),
      provenanceHash: a.string(),
      // Provenance chain (HMAC-SHA256, sealed server-side)
      prevHash: a.string(),
      seq: a.integer(),
      provenanceAlgo: a.string(),
      // Evals / quality scoring
      qualityScore: a.integer(),
      evalJson: a.string(),
      evalSource: a.string(),
      evalAt: a.string(),
    })
    .authorization((allow) => [allow.owner()]),

  // Server-side AI assist: enrichment + prompt review + rubric eval.
  enrichEntry: a
    .query()
    .arguments({
      prompt: a.string().required(),
      title: a.string(),
      tool: a.string(),
      allowedTags: a.string().array(),
    })
    .returns(a.json())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(enrichEntryFn)),

  // Server-side provenance seal: returns sha256:<hmac> for the canonical payload.
  sealEntry: a
    .query()
    .arguments({
      payload: a.string().required(),
      prevHash: a.string(),
    })
    .returns(a.string())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(sealEntryFn)),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: '«FREEPI_SECRET:SECRET_60»',
  },
});
