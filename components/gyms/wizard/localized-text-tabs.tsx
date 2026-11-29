"use client";

import { useState } from "react";
import { CONTENT_LOCALES, type LocalizedTextMap } from "@/lib/gyms/multilingual";
import type { ContentLocale } from "@/lib/types/gym";
import { cn } from "@/lib/utils";

interface LocalizedTextTabsProps {
  label: string;
  value: LocalizedTextMap;
  onChange: (locale: ContentLocale, value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  required?: boolean;
  className?: string;
  onEnter?: () => void;
}

/** AZ/EN/RU tabs around one free-text field. AZ is the base value; EN/RU may stay empty. */
export function LocalizedTextTabs({
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
  required = false,
  className,
  onEnter,
}: LocalizedTextTabsProps) {
  const [activeLocale, setActiveLocale] = useState<ContentLocale>("AZ");

  const fieldClass = cn(
    "w-full bg-[#fafafa] border border-[#ececed] rounded-lg px-3 text-[14px] outline-none placeholder:text-black/30 font-medium transition-all focus:border-[#00b4cc] focus:bg-white",
    multiline ? "h-[60px] py-3 resize-none" : "h-[44px]",
    className,
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[13px] text-black/50 font-medium">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
        <div role="tablist" aria-label={`${label} dilləri`} className="flex items-center gap-1">
          {CONTENT_LOCALES.map((locale) => (
            <button
              key={locale}
              type="button"
              role="tab"
              aria-selected={activeLocale === locale}
              onClick={() => setActiveLocale(locale)}
              className={cn(
                "rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors",
                activeLocale === locale
                  ? "bg-[#00b4cc] text-white"
                  : "bg-[#fafafa] text-black/50 hover:text-black",
              )}
            >
              {locale}
            </button>
          ))}
        </div>
      </div>

      {multiline ? (
        <textarea
          aria-label={`${label} (${activeLocale})`}
          value={value[activeLocale] ?? ""}
          onChange={(e) => onChange(activeLocale, e.target.value)}
          placeholder={placeholder ?? label}
          className={fieldClass}
        />
      ) : (
        <input
          type="text"
          aria-label={`${label} (${activeLocale})`}
          value={value[activeLocale] ?? ""}
          onChange={(e) => onChange(activeLocale, e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            onEnter?.();
          }}
          placeholder={placeholder ?? label}
          className={fieldClass}
        />
      )}
    </div>
  );
}
