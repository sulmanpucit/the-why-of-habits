import { TopicSchema, type Topic } from "@pe/core";

export const topic: Topic = TopicSchema.parse({
  slug: "pushing-your-chair-in",
  order: 1,
  series: "Everyday Autopilot",
  title: "Why do people push their chair in when they leave?",
  hook: "Nobody asked you to.",
  concept: "Norm cues in tidy settings",
  conceptKey: "norm-cues",
  family: null,
  mythCheck: false,
  sources: [
    {
      authors: "Keizer, Lindenberg, Steg",
      year: 2008,
      title: "The spreading of disorder",
      venue: "Science",
      doi: "10.1126/science.1161405",
      url: "https://doi.org/10.1126/science.1161405",
      verified: true,
    },
  ],
  evidence: "speculative",
  visualIdea: "chair",
  notes: "keep it light",
  status: "queued",
});

