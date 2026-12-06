import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { EVENT_TYPE_LABEL, formatDate, formatTime, renderMessageBody, timeAgo } from "@/lib/utils";
import { Badge } from "@/components/ui";
import type { BandEvent, Message, Proposal, ProposalVote } from "@/lib/types/database";

export default async function DashboardPage() {
  const profile = await getCurrentProfile();
  const supabase = await createClient();

  const today = new Date().toISOString().slice(0, 10);

  const [{ data: events }, { data: messages }, { data: proposals }, { data: votes }, { count: songCount }] =
    await Promise.all([
      supabase.from("events").select("*").gte("date", today).order("date").limit(3),
      supabase.from("messages").select("*").order("created_at", { ascending: false }).limit(3),
      supabase.from("proposals").select("*"),
      supabase.from("proposal_votes").select("*"),
      supabase.from("setlist_songs").select("*", { count: "exact", head: true }),
    ]);

  const voteCounts = new Map<string, number>();
  (votes as ProposalVote[] | null)?.forEach((v) =>
    voteCounts.set(v.proposal_id, (voteCounts.get(v.proposal_id) ?? 0) + 1),
  );
  const topCandidates = [...((proposals as Proposal[]) ?? [])]
    .sort((a, b) => (voteCounts.get(b.id) ?? 0) - (voteCounts.get(a.id) ?? 0))
    .slice(0, 3);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-[var(--text-muted)]">Hola, {profile?.full_name.split(" ")[0]}</p>
        <h1 className="font-display text-4xl tracking-wide text-neon">La Nave</h1>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-3">
        <DashCard title="Próximas fechas" href="/calendario" emptyLabel="Sin eventos en el calendario">
          {(events as BandEvent[] | null)?.map((e) => (
            <Link
              key={e.id}
              href="/calendario"
              className="block rounded-lg px-3 py-2.5 hover:bg-[var(--bg-elevated-2)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{e.title}</span>
                <Badge tone="amber">{EVENT_TYPE_LABEL[e.type]}</Badge>
              </div>
              <p className="mt-0.5 text-xs text-[var(--text-faint)]">
                {formatDate(e.date)} {formatTime(e.time) ? `· ${formatTime(e.time)}` : ""}
              </p>
            </Link>
          ))}
        </DashCard>

        <DashCard title="Últimos mensajes" href="/mensajes" emptyLabel="Nadie ha escrito todavía">
          {(messages as Message[] | null)?.map((m) => (
            <div key={m.id} className="rounded-lg px-3 py-2.5">
              <p
                className="line-clamp-2 min-w-0 text-sm break-words"
                dangerouslySetInnerHTML={{ __html: renderMessageBody(m.body) }}
              />
              <p className="mt-0.5 text-xs text-[var(--text-faint)]">{timeAgo(m.created_at)}</p>
            </div>
          ))}
        </DashCard>

        <DashCard title="Candidatas al setlist" href="/setlist" emptyLabel="Nadie ha propuesto temas aún">
          {topCandidates.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-2 rounded-lg px-3 py-2.5">
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.title}</span>
              <Badge tone="success">{voteCounts.get(p.id) ?? 0}</Badge>
            </div>
          ))}
        </DashCard>
      </div>

      <Link href="/setlist" className="panel-rust block px-5 py-4 text-sm text-[var(--text-muted)] hover:border-[var(--neon-orange-dim)]">
        El setlist actual tiene <span className="font-semibold text-[var(--neon-amber)]">{songCount ?? 0}</span> temas confirmados.
        <span className="ml-1 text-[var(--neon-orange)]">Ver setlist →</span>
      </Link>
    </div>
  );
}

function DashCard({
  title,
  href,
  emptyLabel,
  children,
}: {
  title: string;
  href: string;
  emptyLabel: string;
  children: React.ReactNode;
}) {
  const hasChildren = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return (
    <div className="panel min-w-0 p-2">
      <div className="flex items-center justify-between gap-2 px-3 pt-2 pb-1">
        <h2 className="min-w-0 truncate text-sm font-semibold text-[var(--text-muted)]">{title}</h2>
        <Link href={href} className="shrink-0 text-xs text-[var(--neon-orange)] hover:underline">
          Ver todo
        </Link>
      </div>
      {hasChildren ? (
        <div className="space-y-0.5">{children}</div>
      ) : (
        <p className="px-3 py-4 text-sm text-[var(--text-faint)]">{emptyLabel}</p>
      )}
    </div>
  );
}
