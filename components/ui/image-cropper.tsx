"use client";

import { useState, useRef, useEffect, MouseEvent as ReactMouseEvent, TouchEvent as ReactTouchEvent } from "react";
import { Move, X, ZoomIn, ZoomOut } from "lucide-react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/gyms/wizard/wizard-ui";

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

interface ImageCropperProps {
  imageSrc: string;
  onCrop: (croppedFile: File) => void;
  onCancel: () => void;
  aspectRatio?: number; // width / height
  circular?: boolean;
}

export function ImageCropper({
  imageSrc,
  onCrop,
  onCancel,
  aspectRatio = 1,
  circular = true,
}: ImageCropperProps) {
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const imageRef = useRef<HTMLImageElement>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

  const C = 280; // Viewport viewport width & height
  const viewportWidth = C;
  const viewportHeight = C / aspectRatio;

  useEffect(() => {
    if (imageRef.current && imageLoaded) {
      const img = imageRef.current;
      const w = img.naturalWidth;
      const h = img.naturalHeight;

      // Calculate base dimensions to cover viewport
      let baseWidth = viewportWidth;
      let baseHeight = viewportHeight;

      const imgAspect = w / h;
      const viewAspect = viewportWidth / viewportHeight;

      if (imgAspect > viewAspect) {
        // Image is wider, match height
        baseHeight = viewportHeight;
        baseWidth = viewportHeight * imgAspect;
      } else {
        // Image is taller, match width
        baseWidth = viewportWidth;
        baseHeight = viewportWidth / imgAspect;
      }

      setDimensions({ width: baseWidth, height: baseHeight });
      setPosition({ x: 0, y: 0 });
      setZoom(1);
    }
  }, [imageLoaded, imageSrc]);

  // Constraints for panning
  const getMaxOffset = () => {
    const w = dimensions.width * zoom;
    const h = dimensions.height * zoom;
    const maxX = Math.max(0, (w - viewportWidth) / 2);
    const maxY = Math.max(0, (h - viewportHeight) / 2);
    return { maxX, maxY };
  };

  const handleMouseDown = (e: ReactMouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    dragStart.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    };
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging) return;
    const newX = e.clientX - dragStart.current.x;
    const newY = e.clientY - dragStart.current.y;

    const { maxX, maxY } = getMaxOffset();
    setPosition({
      x: Math.min(maxX, Math.max(-maxX, newX)),
      y: Math.min(maxY, Math.max(-maxY, newY)),
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    } else {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    }
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, position, dimensions, zoom]);

  // Touch Support
  const handleTouchStart = (e: ReactTouchEvent) => {
    if (e.touches.length !== 1) return;
    setIsDragging(true);
    dragStart.current = {
      x: e.touches[0].clientX - position.x,
      y: e.touches[0].clientY - position.y,
    };
  };

  const handleTouchMove = (e: ReactTouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    const newX = e.touches[0].clientX - dragStart.current.x;
    const newY = e.touches[0].clientY - dragStart.current.y;

    const { maxX, maxY } = getMaxOffset();
    setPosition({
      x: Math.min(maxX, Math.max(-maxX, newX)),
      y: Math.min(maxY, Math.max(-maxY, newY)),
    });
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  /** Zoom, keeping the picture inside the frame. */
  const applyZoom = (value: number) => {
    const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
    setZoom(newZoom);
    const maxX = Math.max(0, (dimensions.width * newZoom - viewportWidth) / 2);
    const maxY = Math.max(0, (dimensions.height * newZoom - viewportHeight) / 2);
    setPosition((prev) => ({
      x: Math.min(maxX, Math.max(-maxX, prev.x)),
      y: Math.min(maxY, Math.max(-maxY, prev.y)),
    }));
  };

  // Escape cancels the crop only; captured first so the window underneath stays open.
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onCancel();
    };
    document.addEventListener("keydown", escape, true);
    return () => document.removeEventListener("keydown", escape, true);
  }, [onCancel]);

  const handleCropSave = () => {
    if (!imageRef.current) return;
    const img = imageRef.current;

    // Twice the largest size it is shown at, so it stays sharp on phones.
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 1000 / aspectRatio;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Scale translation values from viewport scale to canvas scale
    const scaleFactor = canvas.width / viewportWidth;
    const dw = dimensions.width * zoom * scaleFactor;
    const dh = dimensions.height * zoom * scaleFactor;
    const dx = (canvas.width - dw) / 2 + position.x * scaleFactor;
    const dy = (canvas.height - dh) / 2 + position.y * scaleFactor;

    // JPEG has no transparency, without this it would turn black.
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, dx, dy, dw, dh);

    // Convert canvas to blob/file
    canvas.toBlob(
      (blob) => {
        if (blob) {
          const file = new File([blob], "trainer-cropped.jpg", { type: "image/jpeg" });
          onCrop(file);
        }
      },
      "image/jpeg",
      0.85
    );
  };

  const ICON_BUTTON =
    "flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[4px] text-[#476c8c] transition-colors hover:bg-[#f0f3f6] hover:text-[#14234b] disabled:cursor-not-allowed disabled:opacity-40";

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-[#0b1a2b]/60 p-4 font-sans backdrop-blur-[2px] animate-in fade-in duration-200">
      <div role="dialog" aria-modal="true" aria-labelledby="cropper-title" className="flex w-full max-w-[440px] flex-col overflow-hidden rounded-[6px] border border-[#e6ebf0] bg-white shadow-[0_24px_60px_-20px_rgba(2,22,42,0.35)] animate-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between gap-3 border-b border-[#eef1f4] px-5 py-4">
          <h2 id="cropper-title" className="text-[16px] font-semibold text-[#14234b]">Şəkli kəsin</h2>
          <button type="button" onClick={onCancel} aria-label="Bağla" className={ICON_BUTTON}>
            <X size={18} />
          </button>
        </div>

        <div className="flex flex-col gap-4 p-5">
          <div className="relative flex select-none items-center justify-center overflow-hidden rounded-[6px] bg-[#0f1b2b] pt-6 pb-11">
            <div
              style={{ width: `${viewportWidth}px`, height: `${viewportHeight}px` }}
              className={cn(
                "relative cursor-grab overflow-hidden border-2 border-white/90 shadow-[0_0_0_9999px_rgba(15,27,43,0.7)] active:cursor-grabbing",
                circular ? "rounded-full" : "rounded-[4px]",
              )}
              onMouseDown={handleMouseDown}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            >
              <img
                ref={imageRef}
                src={imageSrc}
                alt=""
                onLoad={() => setImageLoaded(true)}
                style={{
                  width: `${dimensions.width * zoom}px`,
                  height: `${dimensions.height * zoom}px`,
                  transform: `translate(${position.x}px, ${position.y}px)`,
                  position: "absolute",
                  top: "50%",
                  left: "50%",
                  marginTop: `-${(dimensions.height * zoom) / 2}px`,
                  marginLeft: `-${(dimensions.width * zoom) / 2}px`,
                  maxWidth: "none",
                }}
                draggable={false}
                className="pointer-events-none select-none"
              />
            </div>
            <span className="pointer-events-none absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-[4px] bg-black/45 px-2 py-1 text-[11.5px] font-medium text-white/90">
              <Move size={12} /> Sürüşdürərək yerləşdirin
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => applyZoom(zoom - 0.25)} disabled={zoom <= MIN_ZOOM} aria-label="Kiçilt" className={ICON_BUTTON}>
              <ZoomOut size={17} />
            </button>
            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step="0.01"
              value={zoom}
              aria-label="Böyütmə"
              onChange={(e) => applyZoom(parseFloat(e.target.value))}
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-[2px] bg-[#e6ebf0] accent-[#00b4cc]"
            />
            <button type="button" onClick={() => applyZoom(zoom + 0.25)} disabled={zoom >= MAX_ZOOM} aria-label="Böyüt" className={ICON_BUTTON}>
              <ZoomIn size={17} />
            </button>
            <span className="w-11 text-right text-[12px] font-medium text-[#476c8c] tabular-nums">{Math.round(zoom * 100)}%</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#eef1f4] bg-[#fafbfc] px-5 py-4">
          <button type="button" onClick={onCancel} className={cn(SECONDARY_BUTTON, "min-w-[130px]")}>
            Ləğv et
          </button>
          <button type="button" onClick={handleCropSave} className={cn(PRIMARY_BUTTON, "min-w-[130px]")}>
            Yadda saxla
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
