/** صور الأغلفة تُخزَّن في مخزن عام باسم course-covers. نقبل روابط هذا المخزن فقط حتى لا تُحقن روابط خارجية. */
export const COVER_BUCKET = "course-covers";
export const COVER_MIME: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const MAX_COVER_BYTES = 5 * 1024 * 1024;

export function coverPublicUrl(base: string, path: string) {
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/${COVER_BUCKET}/${path}`;
}

export function isCoverUrl(url: string, base: string | undefined) {
  if (!base) return false;
  const prefix = `${base.replace(/\/$/, "")}/storage/v1/object/public/${COVER_BUCKET}/`;
  return url.startsWith(prefix) && !url.includes("..") && url.length < 400;
}
