import { createClient } from "@/lib/supabase/server";
import { CalendarView } from "@/components/CalendarView";
import type { BandEvent, EventAttendee } from "@/lib/types/database";

export default async function CalendarioPage() {
  const supabase = await createClient();

  const [{ data: events }, { data: attendees }] = await Promise.all([
    supabase.from("events").select("*").order("date").order("time"),
    supabase.from("event_attendees").select("*"),
  ]);

  return (
    <CalendarView
      initialEvents={(events as BandEvent[]) ?? []}
      initialAttendees={(attendees as EventAttendee[]) ?? []}
    />
  );
}
