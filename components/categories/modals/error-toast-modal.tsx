"use client";

import { useEffect } from "react";
import { showToast } from "@/components/ui/app-toast";

interface ErrorToastModalProps {
  message: string;
  onClose: () => void;
}

/** Kept so existing pages need no change: mounting it now shows the corner error toast and closes at once. */
export function ErrorToastModal({ message, onClose }: ErrorToastModalProps) {
  useEffect(() => {
    showToast("error", message);
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per mount
  }, []);
  return null;
}
