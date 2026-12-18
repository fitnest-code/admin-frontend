"use client";

import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import { ImageCropper } from "@/components/ui/image-cropper";

const MAX_BYTES = 20 * 1024 * 1024;
const PICTURES = ["image/jpeg", "image/png", "image/webp"];

/**
 * A picture box that shows the current image, opens the file picker on click or drop and says "change" on hover.
 * With {@code aspectRatio} the picture is cropped first (same cropper as trainers); without it the file is used as is.
 */
export function ImageField({
  preview,
  onFile,
  aspectRatio,
  allowSvg,
  className,
  contain,
}: {
  preview: string | null;
  /** Gets the checked (and cropped) file; the caller keeps it and shows the preview it returns on the next render. */
  onFile: (file: File) => void;
  aspectRatio?: number;
  allowSvg?: boolean;
  className?: string;
  /** Show the whole picture instead of filling the box (icons). */
  contain?: boolean;
}) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  function take(file: File | undefined) {
    if (!file) return;
    const svg = allowSvg && (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg"));
    if (!svg && !PICTURES.includes(file.type)) return void toast.error(t.categories.invalidImage);
    if (file.size > MAX_BYTES) return void toast.error(t.categories.imageTooBig);
    if (aspectRatio && !svg) {
      const reader = new FileReader();
      reader.onload = (e) => setCropSrc(e.target?.result as string);
      reader.readAsDataURL(file);
    } else {
      onFile(file);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}
        className={cn(
          "group relative flex w-full cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-[6px] transition-colors",
          preview ? "border border-[#e6ebf0]" : "border border-dashed border-[#d6dde4] bg-[#fafbfc] hover:border-[#00b4cc] hover:bg-[#00b4cc]/[0.04]",
          over && "border-[#00b4cc] bg-[#00b4cc]/[0.06]",
          className,
        )}
      >
        {preview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="" className={cn("absolute inset-0 h-full w-full", contain ? "object-contain p-3" : "object-cover")} />
            <span className="absolute inset-x-0 bottom-0 flex h-9 items-center justify-center gap-1.5 bg-[#0b1a2b]/55 text-[12.5px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
              <ImagePlus size={14} /> {t.categories.changeImage}
            </span>
          </>
        ) : (
          <>
            <span className="flex size-10 items-center justify-center rounded-[6px] bg-white text-[#00a3b8] shadow-sm">
              <ImagePlus size={20} />
            </span>
            <span className="text-[13px] font-medium text-[#14234b]">{t.categories.uploadImage}</span>
          </>
        )}
      </button>
      <input
        ref={input}
        type="file"
        className="hidden"
        accept={allowSvg ? "image/jpeg,image/png,image/webp,image/svg+xml,.svg" : "image/jpeg,image/png,image/webp"}
        onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }}
      />
      {cropSrc && aspectRatio && (
        <ImageCropper
          imageSrc={cropSrc}
          aspectRatio={aspectRatio}
          circular={false}
          onCrop={(file) => { setCropSrc(null); onFile(file); }}
          onCancel={() => setCropSrc(null)}
        />
      )}
    </>
  );
}
