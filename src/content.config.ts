// Every card and article is checked against these templates at build time.
// If a field is missing or misspelled, the build stops and says which file.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const publications = defineCollection({
  loader: glob({ pattern: '[^_]*.md', base: './src/content/publications' }),
  schema: z.object({
    title: z.string(),
    authors: z.string(),
    venue: z.string(),
    date: z.coerce.date(),
    pdf: z.string().startsWith('/pdfs/'),
    links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
    placeholder: z.boolean().default(false),
  }),
});

const events = defineCollection({
  loader: glob({ pattern: '[^_]*.md', base: './src/content/events' }),
  schema: z.object({
    title: z.string(),
    place: z.string().optional(),
    date: z.coerce.date(),
    // The first photo is the card's cover.
    photos: z.array(z.object({ src: z.string().startsWith('/photos/'), alt: z.string(), caption: z.string().optional() })).min(1),
    placeholder: z.boolean().default(false),
  }),
});

const games = defineCollection({
  loader: glob({ pattern: '[^_]*.md', base: './src/content/games' }),
  schema: ({ image }) => z.object({
    title: z.string(),
    subtitle: z.string(),
    cover: image(),
    order: z.number(),
    draft: z.boolean().default(false),       // true = hidden from the site
    placeholder: z.boolean().default(false),
  }),
});

export const collections = { publications, events, games };
