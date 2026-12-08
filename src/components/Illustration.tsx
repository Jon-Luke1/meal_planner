/* eslint-disable @next/next/no-img-element */
// Decorative SVGs live in /public/illustrations (palette-matched, no JS).
export default function Illustration({
  name,
  className = "",
  alt = "",
}: {
  name: "pantry-shelf" | "empty-recipes" | "empty-groceries" | "empty-plan";
  className?: string;
  alt?: string;
}) {
  return <img src={`/illustrations/${name}.svg`} alt={alt} className={className} draggable={false} />;
}

export function EmptyState({
  name,
  children,
}: {
  name: "empty-recipes" | "empty-groceries" | "empty-plan";
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center text-slate">
      <Illustration name={name} className="w-44" />
      <div>{children}</div>
    </div>
  );
}
