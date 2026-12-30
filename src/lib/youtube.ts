import type { Song } from "./room";
const cache = new Map<string, Song[]>();
const decode = (s: string) => new DOMParser().parseFromString(s, "text/html").documentElement.textContent ?? s;
// Each uncached search uses 1 of the daily search quota, so call only on submit.
// The YouTube video ID is stored as the song "code".
export async function searchSongs(query: string): Promise<Song[]> {
  const q = `${query.trim()} karaoke`.toLowerCase();
  const hit = cache.get(q);
  if (hit) return hit;
  const key = import.meta.env.VITE_YOUTUBE_API_KEY;
  if (!key) throw new Error("Add VITE_YOUTUBE_API_KEY to .env and restart the server.");
  const params = new URLSearchParams({ part: "snippet", type: "video", videoEmbeddable: "true", maxResults: "8", q, key });
  const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
  const data = await res.json();
  if (!res.ok) throw new Error(decode(data.error?.message ?? "YouTube search failed."));
  const songs: Song[] = data.items.map((i: any) => ({ code: i.id.videoId, title: decode(i.snippet.title), artist: decode(i.snippet.channelTitle) }));
  cache.set(q, songs);
  return songs;
}
