import { NextResponse } from "next/server";

interface Metadata {
  title: string;
  artist: string | null;
}

async function fetchOEmbed(oembedUrl: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function splitArtistTitle(raw: string): Metadata {
  // Best-effort split for "Artist - Title" / "Title - Artist" style names.
  const parts = raw.split(/\s+-\s+/);
  if (parts.length >= 2) {
    return { title: parts.slice(1).join(" - ").trim(), artist: parts[0].trim() };
  }
  return { title: raw.trim(), artist: null };
}

async function lookupYouTube(url: string): Promise<Metadata | null> {
  const data = await fetchOEmbed(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`);
  const title = typeof data?.title === "string" ? data.title : null;
  if (!title) return null;
  const authorName = typeof data?.author_name === "string" ? data.author_name : null;
  return { title, artist: authorName };
}

async function lookupSpotify(url: string): Promise<Metadata | null> {
  const data = await fetchOEmbed(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`);
  const title = typeof data?.title === "string" ? data.title : null;
  if (!title) return null;
  return splitArtistTitle(title);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get("url");
  if (!url) return NextResponse.json({ error: "Falta el parámetro url." }, { status: 400 });

  let host: string;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return NextResponse.json({ metadata: null });
  }

  let metadata: Metadata | null = null;
  if (host === "youtube.com" || host === "youtu.be" || host === "m.youtube.com") {
    metadata = await lookupYouTube(url);
  } else if (host === "open.spotify.com") {
    metadata = await lookupSpotify(url);
  }

  return NextResponse.json({ metadata });
}
