export type Provider = "youtube" | "vimeo" | "url";
export type Video = { provider: Provider; ref: string };

const YT_ID = /^[\w-]{11}$/;

/** يقبل روابط YouTube وVimeo ورابط مباشر https لملف mp4/webm، ويرفض غيرها. */
export function parseVideoUrl(input: string): Video | null {
  let u: URL;
  try { u = new URL(input.trim()); } catch { return null; }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\./, "");

  if (host === "youtu.be") {
    const id = u.pathname.slice(1);
    return YT_ID.test(id) ? { provider: "youtube", ref: id } : null;
  }
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    const id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/)?.[1] ?? "";
    return YT_ID.test(id) ? { provider: "youtube", ref: id } : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = u.pathname.match(/(?:\/video)?\/(\d+)(?:\/([a-f0-9]+))?/);
    if (!m) return null;
    const hash = m[2] ?? u.searchParams.get("h");
    return { provider: "vimeo", ref: hash ? `${m[1]}:${hash}` : m[1] };
  }
  if (/\.(mp4|webm)$/i.test(u.pathname)) return { provider: "url", ref: u.toString() };
  return null;
}

/** رابط التضمين الآمن. يعيد null إذا كانت القيمة المخزنة غير صالحة. */
export function embedUrl(v: Video): string | null {
  if (v.provider === "youtube") return YT_ID.test(v.ref) ? `https://www.youtube-nocookie.com/embed/${v.ref}?enablejsapi=1&rel=0&modestbranding=1` : null;
  if (v.provider === "vimeo") {
    const [id, hash] = v.ref.split(":");
    return /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}${hash && /^[a-f0-9]+$/.test(hash) ? `?h=${hash}` : ""}` : null;
  }
  return null;
}

export function toVideoUrl(v: Video): string {
  if (v.provider === "youtube") return `https://youtu.be/${v.ref}`;
  if (v.provider === "vimeo") { const [id, h] = v.ref.split(":"); return `https://vimeo.com/${id}${h ? "/" + h : ""}`; }
  return v.ref;
}
