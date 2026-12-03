import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AppDataProvider } from "@/lib/AppDataContext";
import { AppShell } from "@/components/AppShell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");

  const supabase = await createClient();
  const { data: roster } = await supabase
    .from("profiles")
    .select("*")
    .order("full_name");

  return (
    <AppDataProvider profile={profile} roster={roster ?? []}>
      <AppShell>{children}</AppShell>
    </AppDataProvider>
  );
}
