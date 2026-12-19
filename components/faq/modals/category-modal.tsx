"use client";

import { useState, useEffect } from "react";
import { X, Loader2, Upload } from "lucide-react";
import { useT } from "@/lib/i18n";

/** The same limits as in the backend. */
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/avif"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

interface CategoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (data: { name: string; image: File | null }) => Promise<void>;
  initialData?: { id?: number; name: string; imageUrl?: string | null };
  mode?: "create" | "edit";
}

export default function FAQCategoryModal({
  open,
  onOpenChange,
  onSave,
  initialData,
  mode = "create",
}: CategoryModalProps) {
  const t = useT();
  const [name, setName] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setName(initialData?.name ?? "");
      setImage(null);
      setError(null);
    }
  }, [open, initialData]);

  useEffect(() => {
    if (!image) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  if (!open) return null;

  const shownImage = preview ?? initialData?.imageUrl;

  const pickImage = (file: File | undefined) => {
    if (!file) return;
    const allowed = IMAGE_TYPES.includes(file.type) && file.size <= MAX_IMAGE_BYTES;
    setError(allowed ? null : t.faq.imageInvalid);
    if (allowed) setImage(file);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      setError(t.validation.required);
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      await onSave({ name: name.trim(), image });
      onOpenChange(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || t.error.generic);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center font-sans p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => !isSubmitting && onOpenChange(false)} />
      
      <div className="relative z-10 w-full max-w-[450px] max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-[#ececed] flex flex-col items-center p-6 gap-5 shadow-2xl">
        
        {/* Header */}
        <div className="w-full flex items-center justify-between gap-5 text-[#101828] border-b border-[#ececed] pb-3">
          <h2 className="text-[16px] sm:text-[18px] font-semibold leading-tight">
            {mode === "create" ? t.faq.addCategory : t.faq.editCategory}
          </h2>
          <button 
            onClick={() => onOpenChange(false)} 
            disabled={isSubmitting}
            className="w-6 h-6 text-[#101828] hover:text-gray-600 transition-colors flex items-center justify-center disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Content */}
        <div className="w-full flex flex-col gap-4 text-black">
          {error && (
            <div className="p-3 text-[13px] font-medium text-red-600 bg-red-50 rounded-lg border border-red-100">
              {error}
            </div>
          )}

          {/* Picture on the website's FAQ page */}
          <label className="w-full flex flex-col gap-1.5 cursor-pointer">
            <span className="text-[13px] font-medium text-black/60">{t.faq.image}</span>
            <span className="w-full h-[160px] rounded-2xl border border-dashed border-[#99a1af] bg-[#fafafa] flex flex-col items-center justify-center gap-2 overflow-hidden hover:bg-gray-50 transition-colors focus-within:border-[#00b4cc]">
              {shownImage ? (
                <img src={shownImage} alt="" className="w-full h-full object-cover" />
              ) : (
                <>
                  <Upload className="w-7 h-7 text-gray-400" />
                  <span className="text-[12px] text-[#4a5565]">{t.faq.imageInvalid}</span>
                </>
              )}
              <input
                type="file"
                accept={IMAGE_TYPES.join(",")}
                disabled={isSubmitting}
                className="sr-only"
                onChange={(e) => {
                  pickImage(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </span>
          </label>

          {/* Category Name */}
          <div className="w-full flex flex-col gap-1.5">
            <label className="text-[13px] font-medium text-black/60">{t.faq.categoryName}</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isSubmitting}
              placeholder="e.g. General, Payments, Workouts"
              className="w-full h-[42px] rounded-xl bg-[#fafafa] border border-[#ececed] px-4 text-[14px] font-medium outline-none focus:border-[#00b4cc] transition-colors disabled:opacity-60"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="w-full flex items-center justify-end gap-3 border-t border-[#ececed] pt-4 mt-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
            className="h-[42px] px-5 rounded-xl border border-[#dddcdc] text-black font-medium text-[14px] hover:bg-slate-50 transition-all disabled:opacity-50"
          >
            {t.common.cancel}
          </button>
          <button
            onClick={handleSave}
            disabled={isSubmitting || !name.trim()}
            className="h-[42px] px-6 rounded-xl bg-[#00b4cc] text-white flex items-center justify-center font-medium text-[14px] disabled:opacity-50 hover:bg-[#00a4bd] transition-all shadow-md shadow-cyan-50 gap-2"
          >
            {isSubmitting ? (
              <Loader2 className="animate-spin" size={16} />
            ) : (
              t.common.save
            )}
          </button>
        </div>

      </div>
    </div>
  );
}
