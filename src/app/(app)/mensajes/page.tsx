import { createClient } from "@/lib/supabase/server";
import { MessageBoard } from "@/components/MessageBoard";
import type { Message, MessageReaction } from "@/lib/types/database";

export default async function MensajesPage() {
  const supabase = await createClient();
  const [{ data: messages }, { data: reactions }] = await Promise.all([
    supabase.from("messages").select("*").order("created_at", { ascending: true }).limit(200),
    supabase.from("message_reactions").select("*"),
  ]);

  return (
    <MessageBoard
      initialMessages={(messages as Message[]) ?? []}
      initialReactions={(reactions as MessageReaction[]) ?? []}
    />
  );
}
