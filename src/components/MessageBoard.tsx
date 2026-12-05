"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/lib/AppDataContext";
import { AvatarIcon } from "@/components/AvatarIcon";
import { Button, Textarea } from "@/components/ui";
import { notifyBand } from "@/lib/notify";
import { cn, initials, renderMessageBody, timeAgo } from "@/lib/utils";
import type { Message } from "@/lib/types/database";

export function MessageBoard({ initialMessages }: { initialMessages: Message[] }) {
  const { profile, roster } = useAppData();
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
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

  return (
    <div className="flex h-[calc(100dvh-7rem)] flex-col md:h-[calc(100dvh-5rem)]">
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
                      className="cursor-pointer opacity-0 group-hover:opacity-100 hover:text-[var(--danger)]"
                    >
                      Eliminar
                    </button>
                  )}
                </div>
                <div
                  className={cn(
                    "inline-block rounded-2xl px-4 py-2.5 text-left text-sm leading-relaxed [&_a]:text-[var(--neon-amber)] [&_a]:underline",
                    mine
                      ? "rounded-tr-sm bg-[var(--rust-dim)] text-[var(--text)]"
                      : "rounded-tl-sm bg-[var(--bg-elevated-2)]",
                  )}
                  dangerouslySetInnerHTML={{ __html: renderMessageBody(m.body) }}
                />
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
          placeholder="Escribe un mensaje… **negrita**, *cursiva*, pega enlaces de YouTube/Spotify"
          className="flex-1"
        />
        <Button onClick={send} disabled={sending || !draft.trim()}>
          Enviar
        </Button>
      </div>
    </div>
  );
}
