import { createClient } from "@/lib/supabase/server";
import { SetlistView } from "@/components/SetlistView";
import type { Proposal, ProposalVote, SetlistSong } from "@/lib/types/database";

export default async function SetlistPage() {
  const supabase = await createClient();

  const [{ data: songs }, { data: proposals }, { data: votes }] = await Promise.all([
    supabase.from("setlist_songs").select("*").order("position"),
    supabase.from("proposals").select("*").order("created_at"),
    supabase.from("proposal_votes").select("*"),
  ]);

  return (
    <SetlistView
      initialSongs={(songs as SetlistSong[]) ?? []}
      initialProposals={(proposals as Proposal[]) ?? []}
      initialVotes={(votes as ProposalVote[]) ?? []}
    />
  );
}
