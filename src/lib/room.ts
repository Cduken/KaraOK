import { createClient } from "@supabase/supabase-js";
export const db = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);
export type Song = { code: string; title: string; artist: string };
export type Member = { id: string; name: string };
export type Entry = Song & { id: string; by: Member };
export type Room = { code: string; hostId: string; members: Member[]; queue: Entry[]; current: Entry | null; playing: boolean; progress: number };
export const MAX = 8;
async function rpc(fn: string, args: object) {
  const { data: auth } = await db.auth.getSession();
  if (!auth.session) { const { error } = await db.auth.signInAnonymously(); if (error) throw error; }
  const { data, error } = await db.rpc(fn, args);
  if (error) throw error;
  return data;
}
const myId = async () => (await db.auth.getUser()).data.user!.id;
export async function createRoom(name: string) {
  const code: string = await rpc("create_room", { p_name: name });
  return { code, me: { id: await myId(), name } };
}
export async function joinRoom(code: string, name: string) {
  await rpc("join_room", { p_code: code, p_name: name });
  return { id: await myId(), name };
}
export const act = (code: string, action: string, payload: object = {}): Promise<Room> =>
  rpc("room_action", { p_code: code, p_action: action, p_payload: payload });
export function subscribe(code: string, fn: (r: Room) => void) {
  const load = async () => { const { data } = await db.from("rooms").select("state").eq("code", code).maybeSingle(); if (data) fn(data.state); };
  const channel = db.channel(`room:${code}`)
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: `code=eq.${code}` }, (p) => fn(p.new.state as Room))
    .subscribe((status) => { if (status === "SUBSCRIBED") load(); });
  load();
  return () => { db.removeChannel(channel); };
}
