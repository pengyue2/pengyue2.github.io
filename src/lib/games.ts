import { getCollection } from 'astro:content';
export const getGames = async () => (await getCollection('games', (g) => !g.data.draft)).sort((a, b) => a.data.order - b.data.order);
