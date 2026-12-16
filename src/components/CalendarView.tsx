"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/lib/AppDataContext";
import { Badge, Button, EmptyState, Input, Label, Modal, Select, Textarea } from "@/components/ui";
import { AvatarIcon } from "@/components/AvatarIcon";
import { notifyBand } from "@/lib/notify";
import {
  EVENT_TYPE_LABEL,
  cn,
  formatDateLong,
  formatTime,
  initials,
  mapsUrl,
} from "@/lib/utils";
import type { BandEvent, EventAttendee, EventType, RsvpStatus } from "@/lib/types/database";

export function CalendarView({
  initialEvents,
  initialAttendees,
}: {
  initialEvents: BandEvent[];
  initialAttendees: EventAttendee[];
}) {
  const { profile, roster } = useAppData();
  const [events, setEvents] = useState(initialEvents);
  const [attendees, setAttendees] = useState(initialAttendees);
  const [modalOpen, setModalOpen] = useState(false);

  const supabase = createClient();
  const today = new Date().toISOString().slice(0, 10);

  const { upcoming, past } = useMemo(() => {
    const upcoming = events.filter((e) => e.date >= today);
    const past = [...events.filter((e) => e.date < today)].reverse();
    return { upcoming, past };
  }, [events, today]);

  function attendeesFor(eventId: string) {
    return attendees.filter((a) => a.event_id === eventId);
  }

  async function createEvent(form: {
    type: EventType;
    title: string;
    date: string;
    time: string;
    location: string;
    notes: string;
    invited: string[];
  }) {
    const { data, error } = await supabase
      .from("events")
      .insert({
        type: form.type,
        title: form.title,
        date: form.date,
        time: form.time || null,
        location: form.location || null,
        notes: form.notes || null,
        created_by: profile.id,
      })
      .select("*")
      .single();

    if (error || !data) return;
    setEvents((prev) => [...prev, data as BandEvent]);
    notifyBand(`Nuevo ${EVENT_TYPE_LABEL[form.type].toLowerCase()}`, form.title, "/calendario");

    const invited = Array.from(new Set([...form.invited, profile.id]));
    const rows = invited.map((user_id) => ({
      event_id: data.id,
      user_id,
      status: (user_id === profile.id ? "confirmado" : "pendiente") as RsvpStatus,
    }));
    const { data: inserted } = await supabase.from("event_attendees").insert(rows).select("*");
    if (inserted) setAttendees((prev) => [...prev, ...(inserted as EventAttendee[])]);

    setModalOpen(false);
  }

  async function setRsvp(eventId: string, status: RsvpStatus) {
    const { error } = await supabase
      .from("event_attendees")
      .upsert({ event_id: eventId, user_id: profile.id, status }, { onConflict: "event_id,user_id" });
    if (error) return;
    setAttendees((prev) => {
      const exists = prev.some((a) => a.event_id === eventId && a.user_id === profile.id);
      if (exists) {
        return prev.map((a) =>
          a.event_id === eventId && a.user_id === profile.id ? { ...a, status } : a,
        );
      }
      return [...prev, { event_id: eventId, user_id: profile.id, status }];
    });
  }

  async function deleteEvent(eventId: string) {
    const { error } = await supabase.from("events").delete().eq("id", eventId);
    if (error) return;
    setEvents((prev) => prev.filter((e) => e.id !== eventId));
    setAttendees((prev) => prev.filter((a) => a.event_id !== eventId));
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-display text-4xl tracking-wide text-neon">Calendario</h1>
        <Button onClick={() => setModalOpen(true)}>+ Nuevo evento</Button>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          Próximos
        </h2>
        {upcoming.length === 0 ? (
          <EmptyState>Nada en el calendario todavía. ¡Crea un ensayo!</EmptyState>
        ) : (
          <div className="space-y-3">
            {upcoming.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                attendees={attendeesFor(event.id)}
                roster={roster}
                currentUserId={profile.id}
                canManage={event.created_by === profile.id || profile.app_role === "admin"}
                onRsvp={setRsvp}
                onDelete={deleteEvent}
              />
            ))}
          </div>
        )}
      </section>

      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Pasados
          </h2>
          <div className="space-y-3 opacity-60">
            {past.slice(0, 8).map((event) => (
              <EventCard
                key={event.id}
                event={event}
                attendees={attendeesFor(event.id)}
                roster={roster}
                currentUserId={profile.id}
                canManage={false}
                onRsvp={setRsvp}
                onDelete={deleteEvent}
              />
            ))}
          </div>
        </section>
      )}

      <NewEventModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={createEvent}
        roster={roster.filter((m) => m.id !== profile.id)}
      />
    </div>
  );
}

function EventCard({
  event,
  attendees,
  roster,
  currentUserId,
  canManage,
  onRsvp,
  onDelete,
}: {
  event: BandEvent;
  attendees: EventAttendee[];
  roster: ReturnType<typeof useAppData>["roster"];
  currentUserId: string;
  canManage: boolean;
  onRsvp: (eventId: string, status: RsvpStatus) => void;
  onDelete: (eventId: string) => void;
}) {
  const mine = attendees.find((a) => a.user_id === currentUserId);
  const tone = event.type === "concierto" ? "amber" : event.type === "ensayo" ? "success" : "neutral";

  return (
    <div className="panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="mb-1.5 flex items-center gap-2">
            <Badge tone={tone}>{EVENT_TYPE_LABEL[event.type]}</Badge>
            <span className="text-xs text-[var(--text-faint)] capitalize">
              {formatDateLong(event.date)}
              {formatTime(event.time) ? ` · ${formatTime(event.time)}` : ""}
            </span>
          </div>
          <h3 className="font-display text-2xl tracking-wide">{event.title}</h3>
          {event.location && (
            <a
              href={mapsUrl(event.location)}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-sm text-[var(--neon-orange)] hover:underline"
            >
              📍 {event.location}
            </a>
          )}
          {event.notes && <p className="mt-2 text-sm text-[var(--text-muted)]">{event.notes}</p>}
        </div>

        {canManage && (
          <button
            onClick={() => confirm(`¿Eliminar "${event.title}"?`) && onDelete(event.id)}
            className="cursor-pointer text-xs text-[var(--text-faint)] hover:text-[var(--danger)]"
          >
            Eliminar
          </button>
        )}
      </div>

      {attendees.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-4">
          {attendees.map((a) => {
            const member = roster.find((m) => m.id === a.user_id);
            if (!member) return null;
            return (
              <div
                key={a.user_id}
                title={`${member.full_name} · ${a.status}`}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs",
                  a.status === "confirmado" && "border-[var(--success)] text-[var(--success)]",
                  a.status === "rechazado" && "border-[var(--danger)] text-[var(--danger)] opacity-60",
                  a.status === "pendiente" && "border-[var(--border)] text-[var(--text-faint)]",
                )}
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--bg-elevated-2)] text-[9px]">
                  {initials(member.full_name)}
                </span>
                {member.full_name.split(" ")[0]}
              </div>
            );
          })}
        </div>
      )}

      {mine && event.date >= new Date().toISOString().slice(0, 10) && (
        <div className="mt-4 flex items-center gap-2 border-t border-[var(--border)] pt-4">
          <span className="text-xs text-[var(--text-muted)]">¿Asistes?</span>
          <Button
            size="sm"
            variant={mine.status === "confirmado" ? "primary" : "secondary"}
            onClick={() => onRsvp(event.id, "confirmado")}
          >
            Confirmar
          </Button>
          <Button
            size="sm"
            variant={mine.status === "rechazado" ? "danger" : "secondary"}
            onClick={() => onRsvp(event.id, "rechazado")}
          >
            No puedo
          </Button>
        </div>
      )}
    </div>
  );
}

function NewEventModal({
  open,
  onClose,
  onSubmit,
  roster,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (form: {
    type: EventType;
    title: string;
    date: string;
    time: string;
    location: string;
    notes: string;
    invited: string[];
  }) => void;
  roster: ReturnType<typeof useAppData>["roster"];
}) {
  const [type, setType] = useState<EventType>("ensayo");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [invited, setInvited] = useState<string[]>(roster.map((m) => m.id));

  function reset() {
    setType("ensayo");
    setTitle("");
    setDate("");
    setTime("");
    setLocation("");
    setNotes("");
    setInvited(roster.map((m) => m.id));
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        onClose();
        reset();
      }}
      title="Nuevo evento"
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title || !date) return;
          onSubmit({ type, title, date, time, location, notes, invited });
          reset();
        }}
      >
        <div>
          <Label htmlFor="event-type">Tipo</Label>
          <Select id="event-type" value={type} onChange={(e) => setType(e.target.value as EventType)}>
            <option value="ensayo">Ensayo</option>
            <option value="concierto">Concierto</option>
            <option value="otro">Otro</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="event-title">{type === "otro" ? "Título / asunto" : "Título"}</Label>
          <Input
            id="event-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            placeholder={type === "concierto" ? "Sala X — fecha de gira" : "Ensayo semanal"}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="event-date">Fecha</Label>
            <Input id="event-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="event-time">Hora</Label>
            <Input id="event-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
        </div>
        {type !== "otro" && (
          <div>
            <Label htmlFor="event-location">Lugar</Label>
            <Input
              id="event-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Sala de ensayo, sala de conciertos…"
            />
          </div>
        )}
        <div>
          <Label htmlFor="event-notes">Notas</Label>
          <Textarea id="event-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        {roster.length > 0 && (
          <div>
            <Label>Invitar</Label>
            <div className="flex flex-wrap gap-2">
              {roster.map((m) => {
                const checked = invited.includes(m.id);
                return (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() =>
                      setInvited((prev) =>
                        checked ? prev.filter((id) => id !== m.id) : [...prev, m.id],
                      )
                    }
                    className={cn(
                      "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs cursor-pointer",
                      checked
                        ? "border-[var(--neon-orange)] text-[var(--neon-amber)]"
                        : "border-[var(--border)] text-[var(--text-faint)]",
                    )}
                  >
                    <AvatarIcon instrument={m.instrument} size={18} />
                    {m.full_name.split(" ")[0]}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <Button type="submit" className="w-full">
          Crear evento
        </Button>
      </form>
    </Modal>
  );
}
