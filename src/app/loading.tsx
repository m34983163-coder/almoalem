export default function Loading() {
  return (
    <div role="status" aria-label="جارٍ التحميل" className="mx-auto max-w-5xl animate-pulse space-y-4 p-6">
      <div className="h-8 w-1/3 rounded-lg bg-border" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-2xl bg-border" />)}</div>
      <div className="h-48 rounded-2xl bg-border" />
    </div>
  );
}
