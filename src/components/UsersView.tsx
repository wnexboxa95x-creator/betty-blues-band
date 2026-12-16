"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/lib/AppDataContext";
import { AvatarIcon } from "@/components/AvatarIcon";
import { Badge, Button, Input, Label, Modal, Select } from "@/components/ui";
import { INSTRUMENT_LABEL } from "@/lib/utils";
import type { AppRole, Instrument, Profile } from "@/lib/types/database";

export function UsersView() {
  const { profile, roster, setRoster } = useAppData();
  const [addOpen, setAddOpen] = useState(false);
  const [pwdModal, setPwdModal] = useState<{ name: string; password: string } | null>(null);
  const [changePwdFor, setChangePwdFor] = useState<Profile | null>(null);
  const [editing, setEditing] = useState<Profile | null>(null);
  const [copied, setCopied] = useState(false);
  const isAdmin = profile.app_role === "admin";

  async function removeMember(member: Profile) {
    if (!confirm(`¿Eliminar a ${member.full_name} de la banda?`)) return;
    const res = await fetch("/api/admin/users", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: member.id }),
    });
    if (res.ok) setRoster(roster.filter((m) => m.id !== member.id));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-display text-4xl tracking-wide text-neon">Músicos</h1>
        <Button onClick={() => setAddOpen(true)}>+ Añadir músico</Button>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {roster.map((member) => (
          <div key={member.id} className="panel space-y-3 p-5">
            <div className="flex items-center gap-3">
              <AvatarIcon instrument={member.instrument} size={44} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{member.full_name}</p>
                <p className="truncate text-xs text-[var(--text-faint)]">{member.email}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge tone="amber">{INSTRUMENT_LABEL[member.instrument]}</Badge>
              {member.app_role === "admin" && <Badge tone="success">Admin</Badge>}
            </div>
            {member.phone && <p className="text-sm text-[var(--text-muted)]">📞 {member.phone}</p>}

            <div className="flex flex-wrap gap-3 border-t border-[var(--border)] pt-3 text-xs">
              {(member.id === profile.id || isAdmin) && (
                <button onClick={() => setEditing(member)} className="cursor-pointer text-[var(--neon-orange)] hover:underline">
                  Editar
                </button>
              )}
              {member.id === profile.id && (
                <button onClick={() => setChangePwdFor(member)} className="cursor-pointer text-[var(--neon-orange)] hover:underline">
                  Cambiar contraseña
                </button>
              )}
              {member.id !== profile.id && isAdmin && (
                <button onClick={() => removeMember(member)} className="cursor-pointer text-[var(--text-faint)] hover:text-[var(--danger)]">
                  Eliminar
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <AddMemberModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={(member, tempPassword) => {
          setRoster([...roster, member]);
          setAddOpen(false);
          setPwdModal({ name: member.full_name, password: tempPassword });
        }}
      />

      <Modal
        open={!!pwdModal}
        onClose={() => {
          setPwdModal(null);
          setCopied(false);
        }}
        title="Músico añadido"
      >
        <p className="text-sm text-[var(--text-muted)]">
          Comparte esta contraseña temporal con <strong>{pwdModal?.name}</strong> para su primer acceso. Podrá
          cambiarla luego desde su tarjeta.
        </p>
        <div className="mt-3 flex items-center justify-between rounded-lg border border-[var(--rust)] bg-[var(--rust-dim)] px-3 py-2.5">
          <code className="text-sm text-[var(--neon-amber)]">{pwdModal?.password}</code>
          <button
            onClick={() => {
              if (!pwdModal) return;
              navigator.clipboard.writeText(pwdModal.password);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            aria-live="polite"
            className="cursor-pointer text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            {copied ? "¡Copiado!" : "Copiar"}
          </button>
        </div>
        <Button
          className="mt-4 w-full"
          onClick={() => {
            setPwdModal(null);
            setCopied(false);
          }}
        >
          Entendido
        </Button>
      </Modal>

      <ChangePasswordModal member={changePwdFor} onClose={() => setChangePwdFor(null)} />

      <EditProfileModal
        member={editing}
        canEditRole={isAdmin && editing?.id !== profile.id}
        onClose={() => setEditing(null)}
        onSaved={(updated) => {
          setRoster(roster.map((m) => (m.id === updated.id ? updated : m)));
          setEditing(null);
        }}
      />
    </div>
  );
}

function AddMemberModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (member: Profile, tempPassword: string) => void;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [instrument, setInstrument] = useState<Instrument>("voz");
  const [appRole, setAppRole] = useState<AppRole>("member");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function reset() {
    setFullName("");
    setEmail("");
    setPhone("");
    setInstrument("voz");
    setAppRole("member");
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ full_name: fullName, email, phone, instrument, app_role: appRole }),
    });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(json.error ?? "No se pudo crear el músico.");
      return;
    }
    onCreated(
      {
        id: json.userId,
        full_name: fullName,
        email,
        phone: phone || null,
        instrument,
        app_role: appRole,
        created_at: new Date().toISOString(),
      },
      json.tempPassword,
    );
    reset();
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        onClose();
        reset();
      }}
      title="Añadir músico"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="add-member-name">Nombre</Label>
          <Input id="add-member-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div>
          <Label htmlFor="add-member-email">Email</Label>
          <Input
            id="add-member-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div>
          <Label htmlFor="add-member-phone">Teléfono</Label>
          <Input
            id="add-member-phone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="add-member-instrument">Instrumento / rol</Label>
            <Select
              id="add-member-instrument"
              value={instrument}
              onChange={(e) => setInstrument(e.target.value as Instrument)}
            >
              <option value="voz">Voz</option>
              <option value="guitarra">Guitarra</option>
              <option value="bajo">Bajo</option>
              <option value="bateria">Batería</option>
              <option value="teclados">Teclados</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="add-member-role">Permisos</Label>
            <Select id="add-member-role" value={appRole} onChange={(e) => setAppRole(e.target.value as AppRole)}>
              <option value="member">Miembro</option>
              <option value="admin">Admin</option>
            </Select>
          </div>
        </div>
        {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Creando…" : "Crear acceso"}
        </Button>
      </form>
    </Modal>
  );
}

function ChangePasswordModal({ member, onClose }: { member: Profile | null; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Usa al menos 8 caracteres.");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError(error.message);
      return;
    }
    setDone(true);
    setPassword("");
  }

  return (
    <Modal
      open={!!member}
      onClose={() => {
        onClose();
        setDone(false);
        setError(null);
      }}
      title="Cambiar contraseña"
    >
      {done ? (
        <p className="text-sm text-[var(--success)]">Contraseña actualizada.</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="new-password">Nueva contraseña</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
          <Button type="submit" className="w-full">
            Guardar
          </Button>
        </form>
      )}
    </Modal>
  );
}

function EditProfileModal({
  member,
  canEditRole,
  onClose,
  onSaved,
}: {
  member: Profile | null;
  canEditRole: boolean;
  onClose: () => void;
  onSaved: (updated: Profile) => void;
}) {
  const [fullName, setFullName] = useState(member?.full_name ?? "");
  const [phone, setPhone] = useState(member?.phone ?? "");
  const [instrument, setInstrument] = useState<Instrument>(member?.instrument ?? "voz");
  const [appRole, setAppRole] = useState<AppRole>(member?.app_role ?? "member");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function openFor(m: Profile) {
    setFullName(m.full_name);
    setPhone(m.phone ?? "");
    setInstrument(m.instrument);
    setAppRole(m.app_role);
    setError(null);
  }

  // Re-sync whenever the target member changes.
  const [lastId, setLastId] = useState<string | null>(null);
  if (member && member.id !== lastId) {
    setLastId(member.id);
    openFor(member);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!member) return;
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName,
        phone: phone || null,
        instrument,
        ...(canEditRole ? { app_role: appRole } : {}),
      })
      .eq("id", member.id)
      .select("*")
      .single();
    setLoading(false);
    if (error || !data) {
      setError(error?.message ?? "No se pudo guardar.");
      return;
    }
    onSaved(data as Profile);
  }

  return (
    <Modal open={!!member} onClose={onClose} title="Editar perfil">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="edit-member-name">Nombre</Label>
          <Input id="edit-member-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div>
          <Label htmlFor="edit-member-phone">Teléfono</Label>
          <Input
            id="edit-member-phone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="edit-member-instrument">Instrumento / rol</Label>
            <Select
              id="edit-member-instrument"
              value={instrument}
              onChange={(e) => setInstrument(e.target.value as Instrument)}
            >
              <option value="voz">Voz</option>
              <option value="guitarra">Guitarra</option>
              <option value="bajo">Bajo</option>
              <option value="bateria">Batería</option>
              <option value="teclados">Teclados</option>
            </Select>
          </div>
          {canEditRole && (
            <div>
              <Label htmlFor="edit-member-role">Permisos</Label>
              <Select id="edit-member-role" value={appRole} onChange={(e) => setAppRole(e.target.value as AppRole)}>
                <option value="member">Miembro</option>
                <option value="admin">Admin</option>
              </Select>
            </div>
          )}
        </div>
        {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Guardando…" : "Guardar cambios"}
        </Button>
      </form>
    </Modal>
  );
}
