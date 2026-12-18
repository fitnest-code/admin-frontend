"use client";

import { useEffect } from "react";
import { showToast } from "@/components/ui/app-toast";

interface SuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  message?: string;
  type?: "success" | "error";
}

/** Kept so existing pages need no change: opening it now shows the corner toast and closes at once. */
export function SuccessAnimationModal({ isOpen, onClose, message, type = "success" }: SuccessModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    showToast(type, message);
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire once per opening, not when the parent re-creates onClose
  }, [isOpen]);
  return null;
}
