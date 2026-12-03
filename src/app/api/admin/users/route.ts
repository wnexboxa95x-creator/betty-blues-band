import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AppRole, Instrument } from "@/lib/types/database";

function generateTempPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(9));
  return "BB-" + Buffer.from(bytes).toString("base64url");
}

export async function POST(request: Request) {
  const requester = await getCurrentProfile();
  if (!requester || requester.app_role !== "admin") {
    return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  }

  const body = (await request.json()) as {
    full_name: string;
    email: string;
    phone?: string;
    instrument: Instrument;
    app_role: AppRole;
  };

  if (!body.full_name || !body.email) {
    return NextResponse.json({ error: "Nombre y email son obligatorios." }, { status: 400 });
  }

  const tempPassword = generateTempPassword();
  const admin = createAdminClient();

  const { data, error } = await admin.auth.admin.createUser({
    email: body.email,
    password: tempPassword,
    email_confirm: true,
    user_metadata: {
      full_name: body.full_name,
      phone: body.phone ?? null,
      instrument: body.instrument,
      app_role: body.app_role,
    },
  });

  if (error || !data.user) {
    return NextResponse.json({ error: error?.message ?? "No se pudo crear el usuario." }, { status: 400 });
  }

  return NextResponse.json({ userId: data.user.id, tempPassword });
}

export async function DELETE(request: Request) {
  const requester = await getCurrentProfile();
  if (!requester || requester.app_role !== "admin") {
    return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  }

  const { userId } = (await request.json()) as { userId: string };
  if (!userId) return NextResponse.json({ error: "Falta userId." }, { status: 400 });
  if (userId === requester.id) {
    return NextResponse.json({ error: "No puedes eliminar tu propia cuenta." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ ok: true });
}
