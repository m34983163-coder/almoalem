"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ImageIcon } from "lucide-react";
import type { CourseCard, Grade } from "@/lib/landing-data";

/** معرض الكورسات: أزرار للصفوف + بطاقات قابلة للتمرير بالأسهم. */
export default function CourseShowcase({ courses, grades, basePath = "/courses" }: { courses: CourseCard[]; grades: Grade[]; basePath?: string }) {
  const used = useMemo(() => grades.filter((g) => courses.some((c) => c.grade_id === g.id)), [grades, courses]);
  const [grade, setGrade] = useState<string>("all");
  const list = grade === "all" ? courses : courses.filter((c) => c.grade_id === grade);
  const track = useRef<HTMLDivElement>(null);
  const scroll = (dir: 1 | -1) => track.current?.scrollBy({ left: dir * 300 * (document.dir === "rtl" ? -1 : 1), behavior: "smooth" });
  const pill = (active: boolean) => `rounded-lg border px-4 py-2 text-sm font-semibold transition ${active ? "border-brand bg-brand text-white" : "border-border bg-surface hover:border-brand"}`;

  if (courses.length === 0) return <p className="text-center text-muted">لا توجد كورسات منشورة بعد.</p>;
  return (
    <div>
      {used.length > 1 && (
        <div className="mb-6 flex flex-wrap justify-center gap-2">
          <button className={pill(grade === "all")} onClick={() => setGrade("all")}>الكل</button>
          {used.map((g) => <button key={g.id} className={pill(grade === g.id)} onClick={() => setGrade(g.id)}>{g.name}</button>)}
        </div>
      )}
      <div ref={track} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:none]">
        {list.map((c) => (
          <article key={c.id} className="w-[78%] shrink-0 snap-start overflow-hidden rounded-2xl border border-border bg-surface shadow-sm sm:w-[300px]">
            <div className="aspect-video bg-gradient-to-br from-brand/20 to-brand/5">
              {c.cover_url /* eslint-disable-next-line @next/next/no-img-element */ ? <img src={c.cover_url} alt={c.title} loading="lazy" className="h-full w-full object-cover" />
                : <div className="flex h-full items-center justify-center text-brand/50"><ImageIcon size={40} /></div>}
            </div>
            <div className="p-4">
              <h3 className="line-clamp-2 min-h-[3rem] font-extrabold leading-snug">{c.title}</h3>
              <p className="mt-1 line-clamp-1 text-sm text-muted">{c.description ?? " "}</p>
              <p className="mt-2 text-sm font-bold text-brand">{c.is_free ? "مجاني" : `${c.price} ج.م`}</p>
              <Link href={`${basePath}/${c.id}`} className="mt-3 block rounded-lg bg-brand/10 py-2.5 text-center text-sm font-bold text-brand hover:bg-brand/20">عرض التفاصيل</Link>
            </div>
          </article>
        ))}
        {list.length === 0 && <p className="w-full text-center text-muted">لا توجد كورسات لهذا الصف بعد.</p>}
      </div>
      {list.length > 1 && (
        <div className="mt-4 flex justify-center gap-3">
          <button aria-label="السابق" onClick={() => scroll(-1)} className="rounded-lg border border-border bg-surface p-2 hover:border-brand"><ChevronRight size={20} /></button>
          <button aria-label="التالي" onClick={() => scroll(1)} className="rounded-lg border border-border bg-surface p-2 hover:border-brand"><ChevronLeft size={20} /></button>
        </div>
      )}
    </div>
  );
}
