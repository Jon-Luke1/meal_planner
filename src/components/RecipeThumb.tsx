/* eslint-disable @next/next/no-img-element */
// Small recipe photo; falls back to a plate icon when the recipe has no image.
export default function RecipeThumb({ src, size = 44 }: { src?: string | null; size?: number }) {
  const style = { width: size, height: size };
  return src ? (
    <img src={src} alt="" style={style} className="shrink-0 rounded-lg object-cover" referrerPolicy="no-referrer" loading="lazy" />
  ) : (
    <span style={style} className="flex shrink-0 items-center justify-center rounded-lg bg-sand text-lg" aria-hidden>🍽️</span>
  );
}
