"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAppData } from "@/lib/AppDataContext";
import { Badge, Button, EmptyState, Input, Label } from "@/components/ui";
import { notifyBand } from "@/lib/notify";
import { cn } from "@/lib/utils";
import type { Proposal, ProposalVote, SetlistSong } from "@/lib/types/database";

export function SetlistView({
  initialSongs,
  initialProposals,
  initialVotes,
}: {
  initialSongs: SetlistSong[];
  initialProposals: Proposal[];
  initialVotes: ProposalVote[];
}) {
  const { profile, roster } = useAppData();
  const [songs, setSongs] = useState(initialSongs);
  const [proposals, setProposals] = useState(initialProposals);
  const [votes, setVotes] = useState(initialVotes);
  const [newSong, setNewSong] = useState({ title: "", artist: "", link: "" });
  const [newProposal, setNewProposal] = useState({ title: "", artist: "", link: "" });
  const [fillingSong, setFillingSong] = useState(false);
  const [fillingProposal, setFillingProposal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingSetlist, setEditingSetlist] = useState(false);

  const supabase = createClient();
  const isAdmin = profile.app_role === "admin";

  // Pulls title/artist from YouTube or Spotify's public oEmbed metadata for
  // the pasted link, filling only the fields the user hasn't typed into yet.
  async function autofillFromLink(
    link: string,
    setForm: React.Dispatch<React.SetStateAction<{ title: string; artist: string; link: string }>>,
    setLoading: (v: boolean) => void,
  ) {
    if (!link.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/link-metadata?url=${encodeURIComponent(link.trim())}`);
      if (!res.ok) return;
      const { metadata } = (await res.json()) as {
        metadata: { title: string; artist: string | null } | null;
      };
      if (!metadata) return;
      setForm((prev) => ({
        ...prev,
        title: prev.title || metadata.title,
        artist: prev.artist || metadata.artist || prev.artist,
      }));
    } catch {
      // Silently ignore — the fields just stay empty for manual entry.
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const channel = supabase
      .channel("setlist-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "proposals" }, (payload) => {
        if (payload.eventType === "INSERT") {
          setProposals((prev) =>
            prev.some((p) => p.id === payload.new.id) ? prev : [...prev, payload.new as Proposal],
          );
        } else if (payload.eventType === "DELETE") {
          setProposals((prev) => prev.filter((p) => p.id !== payload.old.id));
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "proposal_votes" }, (payload) => {
        if (payload.eventType === "INSERT") {
          const v = payload.new as ProposalVote;
          setVotes((prev) =>
            prev.some((p) => p.proposal_id === v.proposal_id && p.voter_id === v.voter_id) ? prev : [...prev, v],
          );
        } else if (payload.eventType === "DELETE") {
          setVotes((prev) =>
            prev.filter(
              (v) => !(v.proposal_id === payload.old.proposal_id && v.voter_id === payload.old.voter_id),
            ),
          );
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const myProposals = proposals.filter((p) => p.proposed_by === profile.id);
  const myVoteCount = votes.filter((v) => v.voter_id === profile.id).length;

  // Límite real: 3 votos por cada compañero que proponga temas, no 3 en
  // total. Cuenta, de mis votos, cuántos caen en propuestas de ese proponente.
  function votesForProposer(proposerId: string) {
    return votes.filter(
      (v) => v.voter_id === profile.id && proposals.find((p) => p.id === v.proposal_id)?.proposed_by === proposerId,
    ).length;
  }

  const candidates = useMemo(() => {
    return [...proposals]
      .map((p) => ({ proposal: p, votes: votes.filter((v) => v.proposal_id === p.id).length }))
      .sort((a, b) => b.votes - a.votes || a.proposal.created_at.localeCompare(b.proposal.created_at));
  }, [proposals, votes]);

  // CSV: una celda se encierra entre comillas solo si lo necesita, y las
  // comillas internas se duplican (regla estándar de escapado de CSV).
  function csvCell(value: string | number) {
    const s = String(value);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  // Top 15 por votos, más cualquier propuesta empatada con el puesto 15 (para
  // no excluir arbitrariamente a una candidata con los mismos votos que la
  // última del corte). Usa ";" como separador porque Excel en español lo
  // espera por defecto al abrir un .csv con doble clic.
  function exportTop15() {
    const n = 15;
    const cutoffVotes = candidates[Math.min(n, candidates.length) - 1]?.votes ?? 0;
    const hasOverflow = candidates.length > n;
    const rows = candidates
      .filter((c, i) => i < n || c.votes === cutoffVotes)
      .map((c) => ({ ...c, tie: hasOverflow && c.votes === cutoffVotes }));

    const header = ["#", "Título", "Artista", "Propuesto por", "Votos", "Nota"];
    const lines = [header, ...rows.map((r, i) => [
      i + 1,
      r.proposal.title,
      r.proposal.artist ?? "",
      roster.find((m) => m.id === r.proposal.proposed_by)?.full_name ?? "",
      r.votes,
      r.tie ? `Empate en el puesto ${n}` : "",
    ])].map((cols) => cols.map(csvCell).join(";"));

    // BOM inicial para que Excel detecte UTF-8 y no rompa los acentos/ñ.
    const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `top-15-temas-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function addSong(e: React.FormEvent) {
    e.preventDefault();
    if (!newSong.title) return;
    const { data, error } = await supabase
      .from("setlist_songs")
      .insert({
        title: newSong.title,
        artist: newSong.artist || null,
        link: newSong.link || null,
        position: songs.length,
        added_by: profile.id,
      })
      .select("*")
      .single();
    if (error || !data) return;
    setSongs((prev) => [...prev, data as SetlistSong]);
    setNewSong({ title: "", artist: "", link: "" });
  }

  async function removeSong(id: string) {
    await supabase.from("setlist_songs").delete().eq("id", id);
    setSongs((prev) => prev.filter((s) => s.id !== id));
  }

  async function moveSong(id: string, dir: -1 | 1) {
    const idx = songs.findIndex((s) => s.id === id);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= songs.length) return;
    const reordered = [...songs];
    [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
    reordered.forEach((s, i) => (s.position = i));
    setSongs(reordered);
    await Promise.all(
      reordered.map((s) => supabase.from("setlist_songs").update({ position: s.position }).eq("id", s.id)),
    );
  }

  async function addProposal(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!newProposal.title) return;
    if (myProposals.length >= 5) {
      setError("Ya tienes 5 propuestas activas.");
      return;
    }
    const { data, error } = await supabase
      .from("proposals")
      .insert({
        title: newProposal.title,
        artist: newProposal.artist || null,
        link: newProposal.link || null,
        proposed_by: profile.id,
      })
      .select("*")
      .single();
    if (error) {
      setError(error.message);
      return;
    }
    setProposals((prev) => [...prev, data as Proposal]);
    setNewProposal({ title: "", artist: "", link: "" });
    notifyBand(
      "Nueva propuesta de tema",
      newProposal.artist ? `${newProposal.title} · ${newProposal.artist}` : newProposal.title,
      "/setlist",
    );
  }

  async function removeProposal(id: string) {
    await supabase.from("proposals").delete().eq("id", id);
    setProposals((prev) => prev.filter((p) => p.id !== id));
    setVotes((prev) => prev.filter((v) => v.proposal_id !== id));
  }

  async function toggleVote(proposalId: string, alreadyVoted: boolean) {
    setError(null);
    if (alreadyVoted) {
      await supabase.from("proposal_votes").delete().eq("proposal_id", proposalId).eq("voter_id", profile.id);
      setVotes((prev) => prev.filter((v) => !(v.proposal_id === proposalId && v.voter_id === profile.id)));
      return;
    }
    const { error } = await supabase
      .from("proposal_votes")
      .insert({ proposal_id: proposalId, voter_id: profile.id });
    if (error) {
      setError(error.message.includes("votar tu propia") || error.message.includes("3 votos") ? error.message : "No se pudo votar.");
      return;
    }
    setVotes((prev) => [...prev, { proposal_id: proposalId, voter_id: profile.id, created_at: new Date().toISOString() }]);
  }

  async function promoteToSetlist(proposal: Proposal) {
    const { data, error } = await supabase
      .from("setlist_songs")
      .insert({
        title: proposal.title,
        artist: proposal.artist,
        link: proposal.link,
        position: songs.length,
        added_by: profile.id,
      })
      .select("*")
      .single();
    if (error || !data) return;
    setSongs((prev) => [...prev, data as SetlistSong]);
    await removeProposal(proposal.id);
  }

  return (
    <div className="space-y-10">
      <h1 className="font-display text-4xl tracking-wide text-neon">Setlist</h1>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Temas actuales de la banda
          </h2>
          {isAdmin && songs.length > 0 && (
            <button
              onClick={() => setEditingSetlist((v) => !v)}
              className="cursor-pointer text-xs font-medium text-[var(--neon-orange)] hover:underline"
            >
              {editingSetlist ? "Listo" : "Editar lista"}
            </button>
          )}
        </div>
        {songs.length === 0 ? (
          <EmptyState>El setlist todavía está vacío.</EmptyState>
        ) : (
          <ol className="panel divide-y divide-[var(--border)]">
            {songs.map((song, i) => (
              <li key={song.id} className="flex items-center gap-2 px-4 py-3">
                <span className="w-5 shrink-0 text-sm text-[var(--text-faint)]">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{song.title}</p>
                  {song.artist && <p className="text-xs text-[var(--text-faint)]">{song.artist}</p>}
                </div>
                {song.link && <ListenLink href={song.link} />}
                {isAdmin && editingSetlist && (
                  <div className="flex shrink-0 items-center gap-1">
                    <IconBtn onClick={() => moveSong(song.id, -1)} disabled={i === 0} label="Subir">
                      ↑
                    </IconBtn>
                    <IconBtn onClick={() => moveSong(song.id, 1)} disabled={i === songs.length - 1} label="Bajar">
                      ↓
                    </IconBtn>
                    <IconBtn
                      onClick={() => confirm(`¿Quitar "${song.title}" del setlist?`) && removeSong(song.id)}
                      label="Quitar"
                      danger
                    >
                      ✕
                    </IconBtn>
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
        {isAdmin && (
          <form onSubmit={addSong} className="panel flex flex-wrap items-end gap-3 p-4">
            <div className="min-w-[160px] flex-1">
              <Label htmlFor="song-link">Enlace (YouTube o Spotify rellena el resto)</Label>
              <Input
                id="song-link"
                value={newSong.link}
                onChange={(e) => setNewSong((s) => ({ ...s, link: e.target.value }))}
                onBlur={(e) => autofillFromLink(e.target.value, setNewSong, setFillingSong)}
                placeholder="https://…"
              />
            </div>
            <div className="min-w-[160px] flex-1">
              <Label htmlFor="song-title">{fillingSong ? "Título (buscando…)" : "Título"}</Label>
              <Input id="song-title" value={newSong.title} onChange={(e) => setNewSong((s) => ({ ...s, title: e.target.value }))} />
            </div>
            <div className="min-w-[140px] flex-1">
              <Label htmlFor="song-artist">Artista</Label>
              <Input id="song-artist" value={newSong.artist} onChange={(e) => setNewSong((s) => ({ ...s, artist: e.target.value }))} />
            </div>
            <Button type="submit" size="sm">
              Añadir al setlist
            </Button>
          </form>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Upcoming Hits — propón y vota
          </h2>
          <span className="text-xs text-[var(--text-faint)]">
            {myVoteCount} votos usados · máx. 3 por compañero
          </span>
        </div>

        {error && <p className="text-sm text-[var(--danger)]">{error}</p>}

        <div className="grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2">
          <div className="panel space-y-3 p-4">
            <h3 className="text-sm font-medium text-[var(--text-muted)]">Tus propuestas ({myProposals.length}/5)</h3>
            <div className="space-y-2">
              {myProposals.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-elevated-2)] px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate">{p.title}</span>
                  <button onClick={() => removeProposal(p.id)} className="shrink-0 cursor-pointer text-xs text-[var(--text-faint)] hover:text-[var(--danger)]">
                    Quitar
                  </button>
                </div>
              ))}
            </div>
            {myProposals.length < 5 && (
              <form onSubmit={addProposal} className="space-y-2 border-t border-[var(--border)] pt-3">
                <Input
                  aria-label="Enlace de YouTube o Spotify"
                  placeholder="Enlace de YouTube o Spotify (rellena el título solo)"
                  value={newProposal.link}
                  onChange={(e) => setNewProposal((s) => ({ ...s, link: e.target.value }))}
                  onBlur={(e) => autofillFromLink(e.target.value, setNewProposal, setFillingProposal)}
                />
                <Input
                  aria-label="Título del tema"
                  placeholder={fillingProposal ? "Buscando título…" : "Título del tema"}
                  value={newProposal.title}
                  onChange={(e) => setNewProposal((s) => ({ ...s, title: e.target.value }))}
                />
                <Input
                  aria-label="Artista"
                  placeholder="Artista (opcional)"
                  value={newProposal.artist}
                  onChange={(e) => setNewProposal((s) => ({ ...s, artist: e.target.value }))}
                />
                <Button type="submit" size="sm" className="w-full">
                  Proponer tema
                </Button>
              </form>
            )}
          </div>

          <div className="panel space-y-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium text-[var(--text-muted)]">Candidatas</h3>
              {isAdmin && candidates.length > 0 && (
                <button
                  onClick={exportTop15}
                  className="cursor-pointer whitespace-nowrap text-xs font-medium text-[var(--neon-orange)] hover:underline"
                >
                  Exportar Top 15
                </button>
              )}
            </div>
            {candidates.length === 0 && <p className="text-sm text-[var(--text-faint)]">Nadie ha propuesto nada todavía.</p>}
            <div className="space-y-2">
              {candidates.map(({ proposal, votes: voteCount }) => {
                const isMine = proposal.proposed_by === profile.id;
                const voted = votes.some((v) => v.proposal_id === proposal.id && v.voter_id === profile.id);
                const proposer = roster.find((m) => m.id === proposal.proposed_by);
                return (
                  <div key={proposal.id} className="rounded-lg bg-[var(--bg-elevated-2)] px-3 py-2.5">
                    <p className="text-sm font-medium">{proposal.title}</p>
                    <p className="truncate text-xs text-[var(--text-faint)]">
                      {proposal.artist ? `${proposal.artist} · ` : ""}propuesto por {proposer?.full_name.split(" ")[0] ?? "—"}
                    </p>
                    <div className="mt-2 flex items-center gap-3">
                      {proposal.link && <ListenLink href={proposal.link} />}
                      <Badge tone="success">{voteCount}</Badge>
                      {isAdmin && (
                        <button onClick={() => promoteToSetlist(proposal)} className="cursor-pointer whitespace-nowrap text-xs text-[var(--neon-orange)] hover:underline">
                          Al setlist
                        </button>
                      )}
                      <button
                        disabled={isMine || (!voted && votesForProposer(proposal.proposed_by) >= 3)}
                        onClick={() => toggleVote(proposal.id, voted)}
                        className={cn(
                          "ml-auto cursor-pointer rounded-full border px-2.5 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-30",
                          voted
                            ? "border-[var(--neon-orange)] bg-[var(--neon-orange)] text-[#1a0d06]"
                            : "border-[var(--border-strong)] text-[var(--text-muted)]",
                        )}
                      >
                        {voted ? "Votado" : "Votar"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function ListenLink({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title="Escuchar"
      aria-label="Escuchar"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-strong)] text-[var(--neon-orange)] hover:bg-[var(--bg-elevated-2)]"
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5 translate-x-px">
        <path d="M7 5.5v13a1 1 0 0 0 1.5.87l11-6.5a1 1 0 0 0 0-1.74l-11-6.5A1 1 0 0 0 7 5.5Z" />
      </svg>
    </a>
  );
}

function IconBtn({
  children,
  onClick,
  disabled,
  danger,
  label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cn(
        "flex h-6 w-6 cursor-pointer items-center justify-center rounded text-xs text-[var(--text-faint)] hover:bg-[var(--bg-elevated-2)] disabled:cursor-not-allowed disabled:opacity-20",
        danger && "hover:text-[var(--danger)]",
      )}
    >
      {children}
    </button>
  );
}
