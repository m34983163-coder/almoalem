"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveProgress } from "@/app/actions/content";

type Props = {
  lessonId: string;
  provider: "youtube" | "vimeo" | "url";
  embed: string | null;       // رابط التضمين لـ YouTube/Vimeo
  src: string | null;         // رابط mp4 المباشر
  startAt: number;
  alreadyCompleted: boolean;
  nextHref: string | null;
};

declare global { interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void } }

/**
 * التقدم يُحفظ كل 10 ثوانٍ وعند الإيقاف. mp4 المباشر وYouTube يتتبعان الوقت تلقائيًا (وإكمال عند 90%).
 * Vimeo يعرض الفيديو مع زر "تحديد كمكتمل" يدوي. إخفاء الرابط وحده ليس حماية؛ الحماية الفعلية في RLS.
 */
export default function VideoPlayer({ lessonId, provider, embed, src, startAt, alreadyCompleted, nextHref }: Props) {
  const [done, setDone] = useState(alreadyCompleted);
  const [status, setStatus] = useState("");
  const state = useRef({ pos: startAt, watched: 0, last: 0 });
  const videoRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const flush = useCallback(async (completed = false) => {
    const s = state.current;
    const r = await saveProgress({ lessonId, position: Math.floor(s.pos), watched: Math.floor(s.watched), completed });
    if (!r.ok) setStatus("تعذّر حفظ التقدم");
    else { setStatus(""); if (completed) setDone(true); }
  }, [lessonId]);

  const tick = useCallback((pos: number, duration: number) => {
    const s = state.current;
    if (pos > s.pos || Math.abs(pos - s.pos) < 3) s.watched += Math.max(0, Math.min(pos - s.last, 3));
    s.pos = pos; s.last = pos;
    if (Date.now() - (tick as any).t > 10_000 || !(tick as any).t) { (tick as any).t = Date.now(); void flush(false); }
    if (duration > 0 && pos / duration >= 0.9 && !done) void flush(true);
  }, [flush, done]);

  // mp4 مباشر
  useEffect(() => {
    const v = videoRef.current;
    if (!v || provider !== "url") return;
    const onLoaded = () => { if (startAt > 0 && startAt < v.duration - 5) v.currentTime = startAt; };
    const onTime = () => tick(v.currentTime, v.duration);
    const onPause = () => void flush(false);
    v.addEventListener("loadedmetadata", onLoaded); v.addEventListener("timeupdate", onTime); v.addEventListener("pause", onPause);
    return () => { v.removeEventListener("loadedmetadata", onLoaded); v.removeEventListener("timeupdate", onTime); v.removeEventListener("pause", onPause); };
  }, [provider, startAt, tick, flush]);

  // YouTube IFrame API
  useEffect(() => {
    if (provider !== "youtube" || !iframeRef.current) return;
    let timer: ReturnType<typeof setInterval>; let player: any;
    const init = () => {
      player = new window.YT.Player(iframeRef.current, {
        events: {
          onReady: () => { if (startAt > 0) player.seekTo(startAt, true); },
          onStateChange: (e: any) => {
            clearInterval(timer);
            if (e.data === 1) timer = setInterval(() => tick(player.getCurrentTime(), player.getDuration()), 1000);
            if (e.data === 2) { state.current.pos = player.getCurrentTime(); void flush(false); }
            if (e.data === 0) void flush(true);
          },
        },
      });
    };
    if (window.YT?.Player) init();
    else {
      window.onYouTubeIframeAPIReady = init;
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(s);
      }
    }
    return () => { clearInterval(timer); try { player?.destroy?.(); } catch { /* ignore */ } };
  }, [provider, startAt, tick, flush]);

  return (
    <div className="space-y-3">
      <div className="aspect-video overflow-hidden rounded-2xl bg-black">
        {provider === "url" && src ? (
          <video ref={videoRef} src={src} controls controlsList="nodownload" className="h-full w-full" preload="metadata" />
        ) : embed ? (
          <iframe ref={iframeRef} src={embed} title="مشغّل الفيديو" className="h-full w-full" allow="fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : <p className="p-6 text-white">رابط الفيديو غير صالح</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {done ? <span className="font-bold text-green-700">✓ مكتمل</span> : (
          <button onClick={() => flush(true)} className="rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white">تحديد كمكتمل</button>
        )}
        {nextHref && <a href={nextHref} className="rounded-lg border border-border px-4 py-2 text-sm font-bold">الدرس التالي ←</a>}
        {status && <span role="alert" className="text-sm text-red-600">{status}</span>}
      </div>
    </div>
  );
}
