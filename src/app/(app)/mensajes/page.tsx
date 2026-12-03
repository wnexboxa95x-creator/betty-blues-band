import { createClient } from "@/lib/supabase/server";
import { MessageBoard } from "@/components/MessageBoard";
import type { Message } from "@/lib/types/database";

export default async function MensajesPage() {
  const supabase = await createClient();
  const { data: messages } = await supabase
    .from("messages")
    .select("*")
    .order("created_at", { ascending: true })
    .limit(200);

  return <MessageBoard initialMessages={(messages as Message[]) ?? []} />;
}
