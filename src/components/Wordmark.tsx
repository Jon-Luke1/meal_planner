import Image from "next/image";

/** Groceries.Cooking brand lockup: app icon + name in the display font. */
export default function Wordmark({ size = "md" }: { size?: "sm" | "md" }) {
  const px = size === "sm" ? 24 : 32;
  return (
    <span className="inline-flex items-center gap-2">
      <Image src="/icons/icon.svg" alt="" width={px} height={px} className="rounded-lg" unoptimized />
      <span className={`font-display font-semibold tracking-tight ${size === "sm" ? "text-lg" : "text-2xl"}`}>
        Groceries<span className="text-accent">.</span>Cooking
      </span>
    </span>
  );
}
