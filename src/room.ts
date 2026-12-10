import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(url, anonKey);

export interface RoomVote {
  id: string;
  room_code: string;
  voter: string;
  symbol: string;
  impact_bps: number;
}

export async function castVote(roomCode: string, voter: string, symbol: string, impactBps: number): Promise<void> {
  const { error: deleteError } = await supabase
    .from("market_room_votes")
    .delete()
    .eq("room_code", roomCode)
    .eq("voter", voter);
  if (deleteError) throw deleteError;
  const { error } = await supabase.from("market_room_votes").insert({ room_code: roomCode, voter, symbol, impact_bps: impactBps });
  if (error) throw error;
}

export async function fetchVotes(roomCode: string): Promise<RoomVote[]> {
  const { data, error } = await supabase.from("market_room_votes").select("*").eq("room_code", roomCode);
  if (error) throw error;
  return data ?? [];
}
