"use client";

import { cn } from "@/lib/utils";

/** AZ / EN / RU switch: grey track, white pill that slides to the chosen language; always sits at the right edge. */
export function LangSwitch({
  languages,
  value,
  onChange,
  className,
  label = "Dil",
}: {
  languages: string[];
  value: string;
  onChange: (lang: string) => void;
  className?: string;
  label?: string;
}) {
  const index = Math.max(0, languages.indexOf(value));
  return (
    <div role="tablist" aria-label={label} className={cn("relative ml-auto flex w-fit shrink-0 rounded-[4px] bg-[#eef3f6] p-0.5", className)}>
      <span
        aria-hidden
        className="absolute top-0.5 bottom-0.5 left-0.5 w-11 rounded-[4px] bg-white shadow-[0_1px_2px_rgba(20,35,75,0.12)] transition-transform duration-200 ease-out motion-reduce:transition-none"
        style={{ transform: `translateX(${index * 100}%)` }}
      />
      {languages.map((lang) => (
        <button
          key={lang}
          type="button"
          role="tab"
          aria-selected={lang === value}
          onClick={() => onChange(lang)}
          className={cn(
            "relative h-8 w-11 cursor-pointer rounded-[4px] text-xs font-semibold transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-[#00b4cc]/40",
            lang === value ? "text-[#14234b]" : "text-[#476c8c] hover:text-[#14234b]",
          )}
        >
          {lang}
        </button>
      ))}
    </div>
  );
}
