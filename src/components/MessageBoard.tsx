"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/lib/AppDataContext";
import { AvatarIcon } from "@/components/AvatarIcon";
import { Button, Textarea } from "@/components/ui";
import { notifyBand } from "@/lib/notify";
import { cn, initials, renderMessageBody, timeAgo } from "@/lib/utils";
import type { Message, MessageReaction } from "@/lib/types/database";

const EMOJI_OPTIONS = ["👍", "❤️", "😂", "🔥", "🎸", "👏"];

export function MessageBoard({
  initialMessages,
  initialReactions,
}: {
  initialMessages: Message[];
  initialReactions: MessageReaction[];
}) {
  const { profile, roster } = useAppData();
  const [messages, setMessages] = useState(initialMessages);
  const [reactions, setReactions] = useState(initialReactions);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const supabase = createClient();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  useEffect(() => {
    const channel = supabase
      .channel("messages-feed")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          setMessages((prev) => {
            if (prev.some((m) => m.id === payload.new.id)) return prev;
            return [...prev, payload.new as Message];
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "messages" },
        (payload) => {
          setMessages((prev) => prev.filter((m) => m.id !== payload.old.id));
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "message_reactions" },
        (payload) => {
          const r = payload.new as MessageReaction;
          setReactions((prev) =>
            prev.some((p) => p.message_id === r.message_id && p.user_id === r.user_id && p.emoji === r.emoji)
              ? prev
              : [...prev, r],
          );
        },
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "message_reactions" },
        (payload) => {
          const r = payload.old as MessageReaction;
          setReactions((prev) =>
            prev.filter((p) => !(p.message_id === r.message_id && p.user_id === r.user_id && p.emoji === r.emoji)),
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function send() {
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    const { data, error } = await supabase
      .from("messages")
      .insert({ author_id: profile.id, body })
      .select("*")
      .single();
    setSending(false);
    if (error) return;
    setDraft("");
    setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data as Message]));
    notifyBand(profile.full_name, body.slice(0, 120), "/mensajes");
  }

  async function removeMessage(id: string) {
    await supabase.from("messages").delete().eq("id", id);
    setMessages((prev) => prev.filter((m) => m.id !== id));
  }

  function reactionsFor(messageId: string) {
    const mine = new Set<string>();
    const counts = new Map<string, number>();
    for (const r of reactions) {
      if (r.message_id !== messageId) continue;
      counts.set(r.emoji, (counts.get(r.emoji) ?? 0) + 1);
      if (r.user_id === profile.id) mine.add(r.emoji);
    }
    return [...counts.entries()].map(([emoji, count]) => ({ emoji, count, mine: mine.has(emoji) }));
  }

  async function toggleReaction(messageId: string, emoji: string) {
    setPickerFor(null);
    const alreadyMine = reactions.some(
      (r) => r.message_id === messageId && r.user_id === profile.id && r.emoji === emoji,
    );
    if (alreadyMine) {
      await supabase
        .from("message_reactions")
        .delete()
        .eq("message_id", messageId)
        .eq("user_id", profile.id)
        .eq("emoji", emoji);
      setReactions((prev) =>
        prev.filter((r) => !(r.message_id === messageId && r.user_id === profile.id && r.emoji === emoji)),
      );
    } else {
      const { error } = await supabase
        .from("message_reactions")
        .insert({ message_id: messageId, user_id: profile.id, emoji });
      if (!error) {
        setReactions((prev) => [
          ...prev,
          { message_id: messageId, user_id: profile.id, emoji, created_at: new Date().toISOString() },
        ]);
      }
    }
  }

  return (
    <div className="flex h-[calc(100dvh-11rem)] flex-col md:h-[calc(100dvh-6.5rem)]">
      <h1 className="font-display mb-5 text-4xl tracking-wide text-neon">Mensajes</h1>

      <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto pr-1">
        {messages.length === 0 && (
          <p className="pt-10 text-center text-sm text-[var(--text-faint)]">
            Todavía no hay mensajes. Rompe el hielo ✌️
          </p>
        )}
        {messages.map((m) => {
          const author = roster.find((p) => p.id === m.author_id);
          const mine = m.author_id === profile.id;
          const msgReactions = reactionsFor(m.id);
          return (
            <div key={m.id} className={cn("flex items-start gap-3", mine && "flex-row-reverse")}>
              {author ? (
                <AvatarIcon instrument={author.instrument} size={34} />
              ) : (
                <div className="flex h-[34px] w-[34px] items-center justify-center rounded-full border border-[var(--border)] text-xs">
                  {initials("? ?")}
                </div>
              )}
              <div className={cn("group max-w-[75%]", mine && "text-right")}>
                <div className={cn("mb-1 flex items-center gap-2 text-xs text-[var(--text-faint)]", mine && "justify-end")}>
                  <span className="font-medium text-[var(--text-muted)]">
                    {author?.full_name ?? "Antiguo miembro"}
                  </span>
                  <span>{timeAgo(m.created_at)}</span>
                  {mine && (
                    <button
                      onClick={() => removeMessage(m.id)}
                      className="cursor-pointer hover:text-[var(--danger)]"
                    >
                      Eliminar
                    </button>
                  )}
                </div>
                <div
                  className={cn(
                    "inline-block rounded-2xl px-4 py-2.5 text-left text-sm leading-relaxed break-words [&_a]:text-[var(--neon-amber)] [&_a]:underline [&_a]:break-all",
                    mine
                      ? "rounded-tr-sm bg-[var(--rust-dim)] text-[var(--text)]"
                      : "rounded-tl-sm bg-[var(--bg-elevated-2)]",
                  )}
                  dangerouslySetInnerHTML={{ __html: renderMessageBody(m.body) }}
                />

                <div className={cn("mt-1 flex flex-wrap items-center gap-1", mine && "justify-end")}>
                  {msgReactions.map(({ emoji, count, mine: isMine }) => (
                    <button
                      key={emoji}
                      onClick={() => toggleReaction(m.id, emoji)}
                      className={cn(
                        "inline-flex min-h-9 cursor-pointer items-center rounded-full border px-2.5 text-xs leading-none",
                        isMine
                          ? "border-[var(--neon-orange)] bg-[var(--rust-dim)]"
                          : "border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--border-strong)]",
                      )}
                    >
                      {emoji} {count}
                    </button>
                  ))}
                  <button
                    onClick={() => setPickerFor((p) => (p === m.id ? null : m.id))}
                    aria-label="Añadir reacción"
                    className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--border)] text-xs leading-none text-[var(--text-faint)] hover:text-[var(--text)]"
                  >
                    +
                  </button>
                </div>

                {pickerFor === m.id && (
                  <div
                    className={cn(
                      "mt-1 flex max-w-full flex-wrap gap-1 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)] p-1",
                      mine && "ml-auto justify-end",
                    )}
                  >
                    {EMOJI_OPTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => toggleReaction(m.id, emoji)}
                        className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded-full text-base leading-none hover:scale-125 hover:bg-[var(--bg-elevated-2)] transition-transform"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="mt-4 flex items-end gap-3 border-t border-[var(--border)] pt-4">
        <Textarea
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder="Escribe un mensaje…"
          className="flex-1"
        />
        <Button onClick={send} disabled={sending || !draft.trim()}>
          Enviar
        </Button>
      </div>
    </div>
  );
}
