import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/auth";
import { UsersView } from "@/components/UsersView";

export default async function UsuariosPage() {
  const profile = await getCurrentProfile();
  if (profile?.app_role !== "admin") redirect("/");

  return <UsersView />;
}
