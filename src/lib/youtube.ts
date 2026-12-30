import type { Song } from "./room";
const cache = new Map<string, Song[]>();
const decode = (s: string) =>
  new DOMParser().parseFromString(s, "text/html").documentElement.textContent ??
  s;
// Each uncached search uses 1 of the daily search quota, so call only on submit.
// The YouTube video ID is stored as the song "code".
export async function searchSongs(query: string): Promise<Song[]> {
  const q = `${query.trim()} karaoke`.toLowerCase();
  const hit = cache.get(q);
  if (hit) return hit;
  const key = import.meta.env.VITE_YOUTUBE_API_KEY;
  if (!key)
    throw new Error("Add VITE_YOUTUBE_API_KEY to .env and restart the server.");
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoEmbeddable: "true",
    maxResults: "8",
    q,
    key,
  });
  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/search?${params}`,
  );
  const data = await res.json();
  if (!res.ok)
    throw new Error(decode(data.error?.message ?? "YouTube search failed."));
  const songs: Song[] = data.items.map((i: any) => ({
    code: i.id.videoId,
    title: decode(i.snippet.title),
    artist: decode(i.snippet.channelTitle),
  }));
  cache.set(q, songs);
  return songs;
}

async function get(path: string, params: Record<string, string>) {
  const query = new URLSearchParams({
    ...params,
    key: import.meta.env.VITE_YOUTUBE_API_KEY,
  });
  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/${path}?${query}`,
  );
  const data = await res.json();
  if (!res.ok)
    throw new Error(data.error?.message ?? "YouTube request failed.");
  return data;
}

// Songs from the current video's channel. These calls don't use the search quota.
async function fromChannel(videoId: string): Promise<Song[]> {
  const video = await get("videos", { part: "snippet", id: videoId });
  const channel = await get("channels", {
    part: "contentDetails",
    id: video.items[0].snippet.channelId,
  });
  const list = await get("playlistItems", {
    part: "snippet",
    maxResults: "50",
    playlistId: channel.items[0].contentDetails.relatedPlaylists.uploads,
  });
  return list.items
    .map((i: any) => ({
      code: i.snippet.resourceId.videoId,
      title: i.snippet.title,
      artist: i.snippet.videoOwnerChannelTitle,
    }))
    .filter(
      (s: Song) =>
        s.code !== videoId &&
        /karaoke|videoke|instrumental/i.test(`${s.title} ${s.artist}`),
    );
}

// Nothing playing: one general search, saved for a day to protect the search quota.
async function popular(): Promise<Song[]> {
  try {
    const saved = JSON.parse(localStorage.getItem("karaok:popular") ?? "null");
    if (saved && Date.now() - saved.at < 86_400_000) return saved.songs;
  } catch {
    /* fetch again */
  }
  const songs = await searchSongs("OPM hits");
  localStorage.setItem(
    "karaok:popular",
    JSON.stringify({ at: Date.now(), songs }),
  );
  return songs;
}

export async function recommend(videoId?: string): Promise<Song[]> {
  let songs = videoId ? await fromChannel(videoId) : [];
  if (!songs.length) songs = await popular();
  const picks = [...songs].sort(() => Math.random() - 0.5).slice(0, 12);
  const status = await get("videos", {
    part: "status",
    id: picks.map((s) => s.code).join(","),
  });
  const ok = new Set(
    status.items.filter((v: any) => v.status.embeddable).map((v: any) => v.id),
  );
  return picks.filter((s) => ok.has(s.code)).slice(0, 8);
}
