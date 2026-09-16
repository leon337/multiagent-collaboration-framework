import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const episodes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/episodes' }),
  schema: z.object({
    number: z.number().int().min(1).max(12),
    title: z.string().min(3),
    description: z.string().min(20),
    durationTarget: z.literal('7–10 min'),
    learningObjectives: z.array(z.string().min(3)).min(2),
    chapters: z.array(z.object({ title: z.string(), summary: z.string() })).min(3),
    keyConcepts: z.array(z.string().min(2)).min(2),
    status: z.enum(['planned', 'producing', 'published', 'revised']),
    explainerUrl: z.string().url().nullable(),
    explainerEmbedUrl: z.string().url().nullable(),
    localMediaPath: z.string().startsWith('/media/').nullable(),
  }),
});

export const collections = { episodes };
