// Loads and checks the JSON config files in src/content.
import { z } from 'astro/zod';
import siteJson from '../content/site.json';
import profileJson from '../content/profile.json';
import affiliationsJson from '../content/affiliations.json';
import musicJson from '../content/music.json';

export const site = z.object({
  title: z.string(),
  description: z.string(),
  background: z.string(),            // file prefix in public/backgrounds
  indexBackSide: z.boolean(),        // let search engines list the Back side?
  backTitle: z.string(),
  backTagline: z.string(),
  reviewTools: z.boolean(),          // Phase 1 background switcher
}).parse(siteJson);

export const profile = z.object({
  greeting: z.string(),
  bio: z.array(z.string()),
  contact: z.array(z.object({ label: z.string(), text: z.string(), url: z.string() })),
  links: z.array(z.object({ label: z.string(), url: z.string() })),
  placeholder: z.boolean().optional(),
}).parse(profileJson);

export const affiliations = z.array(z.object({
  name: z.string(),
  short: z.string(),                 // shown when there is no logo
  role: z.string(),
  years: z.string(),
  status: z.enum(['current', 'past']),
  url: z.string().optional(),
  logo: z.string().optional(),       // e.g. "/logos/uni.svg"
  placeholder: z.boolean().optional(),
})).parse(affiliationsJson);

export const music = z.array(z.object({ title: z.string(), src: z.string(),   placeholder: z.boolean().optional(),
})).parse(musicJson);
