"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Edit3, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  useDeleteGymRoom,
  useGymDetailsAdmin,
  useUpdateGymRoomName,
  useUpdateGymStep5,
} from "@/lib/query/gym-query";
import {
  ImagePrepareError,
  MAX_TOTAL_UPLOAD_BYTES,
  prepareUploadImage,
  totalFileBytes,
} from "@/lib/image/prepare-upload-image";
import { useGymStore } from "@/lib/store/gym-store";
import { apiGet, apiPost } from "@/lib/api/client";
import { useLanguages } from "@/lib/query/use-languages";
import { useI18nStore } from "@/lib/i18n";
import { CHOICE, CHOICE_ON, FIELD, Section, StepFooter } from "@/components/gyms/wizard/wizard-ui";

const MAX_PHOTOS = 9;
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";
const ICON_BTN = "flex h-7 w-7 cursor-pointer items-center justify-center rounded-[4px] bg-white shadow-sm transition-colors hover:bg-[#f6f8fa]";
const TILE = "aspect-[4/3] overflow-hidden rounded-[6px]";

const imageUrl = (urlOrFsId?: string | null) =>
  !urlOrFsId ? "" : urlOrFsId.startsWith("http") || urlOrFsId.startsWith("/") ? urlOrFsId : `/api/v1/media/stream/${urlOrFsId}`;

const T: Record<string, Record<string, string>> = {
  AZ: {
    category: "Kateqoriya seçimi", photos: "şəkilləri", cover: "Əsas şəkil", add: "Şəkil əlavə et", edit: "Düzəliş et",
    name: "Ad (məs: SPA)", hint: "Əsas şəkil tələb olunur, digərləri istəyə bağlıdır", formats: "Bir dəfəyə bir neçə şəkil seçə bilərsiniz. JPG, PNG, WEBP və ya HEIC.",
    cancel: "Ləğv et", save: "Yadda saxla", saved: "Şəkillər yeniləndi", error: "Xəta baş verdi", noPhotos: "Şəkil yoxdur",
    needName: "Şəkillərin adlarını daxil edin", tooMany: "Yalnız {n} şəkil əlavə etmək olar", loading: "Yüklənir...",
    change: "Dəyiş", remove: "Sil", nameLang: "Ad dili",
  },
  EN: {
    category: "Category", photos: "photos", cover: "Main photo", add: "Add photo", edit: "Edit",
    name: "Name (e.g. SPA)", hint: "Main photo is required, others are optional", formats: "You can pick several at once. JPG, PNG, WEBP or HEIC.",
    cancel: "Cancel", save: "Save", saved: "Photos updated", error: "An error occurred", noPhotos: "No photos",
    needName: "Enter a name for every photo", tooMany: "Only {n} more photos can be added", loading: "Loading...",
    change: "Change", remove: "Remove", nameLang: "Name language",
  },
  RU: {
    category: "Категория", photos: "фото", cover: "Главное фото", add: "Добавить фото", edit: "Изменить",
    name: "Название (напр. SPA)", hint: "Главное фото обязательно, остальные по желанию", formats: "Можно выбрать несколько сразу. JPG, PNG, WEBP или HEIC.",
    cancel: "Отмена", save: "Сохранить", saved: "Фото обновлены", error: "Произошла ошибка", noPhotos: "Нет фото",
    needName: "Введите название каждого фото", tooMany: "Можно добавить ещё {n} фото", loading: "Загрузка...",
    change: "Заменить", remove: "Удалить", nameLang: "Язык названия",
  },
};

/** A photo picked in edit mode, not uploaded yet. `replaces` is the saved photo it swaps out. */
type NewPhoto = { key: string; categoryId: number; file: File; preview: string; name: string; replaces?: number };

export function ImagesTab() {
  const gymId = useGymStore((s) => s.gymId);
  const id = gymId ? Number(gymId) : null;
  const { data: gym } = useGymDetailsAdmin(id);
  const { languages } = useLanguages();
  const primaryLang = languages.includes("AZ") ? "AZ" : languages[0] ?? "AZ";
  const lt = T[useI18nStore((s) => s.locale)] || T.AZ;

  const saveStep5 = useUpdateGymStep5();
  const deleteRoom = useDeleteGymRoom();
  const renameRoom = useUpdateGymRoomName();

  const categories = useMemo(() => {
    if (!gym) return [];
    const all = [...(gym.mainCategories || []), ...(gym.subCategories || [])];
    return all.length ? all : gym.categories || [];
  }, [gym]);
  const [activeId, setActiveId] = useState<number | null>(null);
  useEffect(() => {
    if (categories.length && !categories.some((c) => c.id === activeId)) setActiveId(categories[0].id);
  }, [categories, activeId]);

  // Edit draft: nothing is sent until Yadda saxla.
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [covers, setCovers] = useState<Record<number, { file: File; preview: string }>>({});
  const [added, setAdded] = useState<NewPhoto[]>([]);
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  const [names, setNames] = useState<Record<number, string>>({});
  const [lang, setLang] = useState(primaryLang);
  const [namesByLang, setNamesByLang] = useState<Record<string, Record<number, string>>>({});
  const [translated, setTranslated] = useState(false);
  const coverInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<{ roomId?: number; key?: string } | null>(null);

  const reset = () => {
    Object.values(covers).forEach((c) => URL.revokeObjectURL(c.preview));
    added.forEach((p) => URL.revokeObjectURL(p.preview));
    setCovers({});
    setAdded([]);
    setRemoved(new Set());
    setNames({});
    setNamesByLang({});
    setTranslated(false);
    setLang(primaryLang);
    setEditing(false);
  };

  // Other-language names of saved photos, loaded once per edit session.
  useEffect(() => {
    if (!editing || !gym?.rooms?.length || languages.length < 2) return;
    let cancelled = false;
    (async () => {
      const byLang: Record<string, Record<number, string>> = Object.fromEntries(languages.map((l) => [l, {}]));
      await Promise.all(
        gym.rooms.map(async (room) => {
          try {
            const res = await apiGet<any>("/admin/translations", { params: { entityType: "ROOM", entityId: String(room.id), fieldName: "name" } });
            const list = Array.isArray(res) ? res : res?.data || [];
            list.forEach((t: any) => {
              const l = String(t.languageCode || "").toUpperCase();
              if (t.fieldName === "name" && byLang[l]) byLang[l][room.id] = t.fieldValue || "";
            });
          } catch { /* a missing translation is just empty */ }
        }),
      );
      if (!cancelled) setNamesByLang(byLang);
    })();
    return () => { cancelled = true; };
  }, [editing, gym?.rooms, languages]);

  if (!gym) return <div className="flex items-center justify-center py-24 text-sm text-muted-foreground">{lt.loading}</div>;

  const firstId = categories[0]?.id;
  // Photos saved without a category show under the first one, so none are hidden.
  const saved = (gym.rooms || []).filter((r) => (r.categoryId ?? firstId) === activeId && !removed.has(r.id));
  const fresh = added.filter((p) => p.categoryId === activeId);
  const count = saved.length + fresh.filter((p) => !p.replaces).length;
  const savedCover = gym.descriptions?.find((d) => d.categoryId === activeId)?.coverImageUrl || (activeId === firstId ? gym.coverImageUrl : "");
  const cover = activeId != null && covers[activeId] ? covers[activeId].preview : imageUrl(savedCover);
  const activeName = categories.find((c) => c.id === activeId)?.name ?? "";

  const prepare = async (files: File[]) => {
    const out: File[] = [];
    for (const file of files) {
      try { out.push(await prepareUploadImage(file)); }
      catch (err) { toast.error(err instanceof ImagePrepareError ? `${file.name}: ${err.message}` : lt.error); }
    }
    return out;
  };

  const pickCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const [file] = await prepare(Array.from(e.target.files ?? []).slice(0, 1));
    e.target.value = "";
    if (!file || activeId == null) return;
    setCovers((prev) => {
      if (prev[activeId]) URL.revokeObjectURL(prev[activeId].preview);
      return { ...prev, [activeId]: { file, preview: URL.createObjectURL(file) } };
    });
  };

  const addPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const categoryId = activeId;
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (categoryId == null || !picked.length) return;
    const free = MAX_PHOTOS - count;
    if (picked.length > free) toast.error(lt.tooMany.replace("{n}", String(free)));
    const files = await prepare(picked.slice(0, free));
    setAdded((prev) => [
      ...prev,
      ...files.map((file) => ({ key: crypto.randomUUID(), categoryId, file, preview: URL.createObjectURL(file), name: "" })),
    ]);
  };

  const replacePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = replaceTarget.current;
    const [file] = await prepare(Array.from(e.target.files ?? []).slice(0, 1));
    e.target.value = "";
    if (!file || !target || activeId == null) return;
    const preview = URL.createObjectURL(file);
    if (target.key) {
      setAdded((prev) => prev.map((p) => {
        if (p.key !== target.key) return p;
        URL.revokeObjectURL(p.preview);
        return { ...p, file, preview };
      }));
    } else if (target.roomId != null) {
      const room = gym.rooms.find((r) => r.id === target.roomId);
      setRemoved((prev) => new Set(prev).add(target.roomId!));
      setAdded((prev) => [...prev, { key: crypto.randomUUID(), categoryId: activeId, file, preview, name: names[target.roomId!] ?? room?.name ?? "", replaces: target.roomId }]);
    }
  };

  const openReplace = (target: { roomId?: number; key?: string }) => {
    replaceTarget.current = target;
    replaceInput.current?.click();
  };

  const dropNew = (key: string) =>
    setAdded((prev) => prev.filter((p) => {
      if (p.key !== key) return true;
      URL.revokeObjectURL(p.preview);
      // Removing a replacement keeps the old photo removed too: the user deleted both.
      return false;
    }));

  const save = async () => {
    if (id == null) return;
    const keptNames = gym.rooms.filter((r) => !removed.has(r.id)).map((r) => names[r.id] ?? r.name ?? "");
    if (added.some((p) => !p.name.trim()) || keptNames.some((n) => !n.trim())) return toast.error(lt.needName);

    const coverList = Object.entries(covers).map(([cid, c]) => ({ categoryId: Number(cid), file: c.file }));
    const mainCover = firstId != null ? covers[firstId]?.file : undefined;
    const bytes = totalFileBytes([mainCover ?? null, ...coverList.map((c) => c.file), ...added.map((p) => p.file)]);
    if (bytes > MAX_TOTAL_UPLOAD_BYTES) return toast.error(`${lt.error}: ~${Math.round(bytes / 1048576)}MB`);

    setBusy(true);
    try {
      // Upload first, delete after: a failed upload never costs a saved photo.
      if (coverList.length || added.length) {
        await saveStep5.mutateAsync({
          id,
          coverPhoto: mainCover,
          categoryCovers: coverList.map((c) => c.file),
          categoryCoverCategoryIds: coverList.map((c) => c.categoryId),
          roomNames: added.map((p) => p.name.trim()),
          roomCategoryIds: added.map((p) => p.categoryId),
          roomPhotos: added.map((p) => p.file),
        });
      }
      await Promise.all([...removed].map((roomId) => deleteRoom.mutateAsync({ id, roomId })));
      await Promise.all(
        gym.rooms
          .filter((r) => !removed.has(r.id) && names[r.id] !== undefined && names[r.id].trim() !== r.name)
          .map((r) => renameRoom.mutateAsync({ id, roomId: r.id, name: names[r.id].trim() })),
      );
      const translations = languages
        .filter((l) => l !== primaryLang)
        .flatMap((l) => gym.rooms
          .filter((r) => !removed.has(r.id) && namesByLang[l]?.[r.id]?.trim())
          .map((r) => ({ entityType: "ROOM", entityId: String(r.id), fieldName: "name", languageCode: l, fieldValue: namesByLang[l][r.id].trim() })));
      if (translations.length) await apiPost("/admin/translations/bulk", translations);
      toast.success(lt.saved);
      reset();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || lt.error);
    } finally {
      setBusy(false);
    }
  };

  const dirty = Object.keys(covers).length > 0 || added.length > 0 || removed.size > 0 ||
    gym.rooms.some((r) => names[r.id] !== undefined && names[r.id] !== r.name) ||
    translated;

  const nameField = (value: string, onChange: (v: string) => void, label: string) => (
    <input type="text" placeholder={lt.name} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cn(FIELD, "h-9 text-[13px]")} />
  );
  const caption = (text: string) => (
    <span className="flex h-9 items-center truncate text-[13px] text-[#14234b]" title={text}>{text || "—"}</span>
  );
  const actions = (onChange: () => void, onRemove: (() => void) | null, label: string) => (
    <div className="absolute top-1.5 right-1.5 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
      <button type="button" title={lt.change} aria-label={`${label}: ${lt.change}`} onClick={onChange} className={cn(ICON_BTN, "text-[#14234b]")}>
        <Edit3 size={14} />
      </button>
      {onRemove ? (
        <button type="button" title={lt.remove} aria-label={`${label}: ${lt.remove}`} onClick={onRemove} className={cn(ICON_BTN, "text-[#e5484d]")}>
          <X size={14} />
        </button>
      ) : null}
    </div>
  );
  const savedName = (roomId: number, fallback: string) =>
    lang === primaryLang ? names[roomId] ?? fallback : namesByLang[lang]?.[roomId] ?? "";
  const setSavedName = (roomId: number, v: string) =>
    lang === primaryLang
      ? setNames((prev) => ({ ...prev, [roomId]: v }))
      : (setTranslated(true), setNamesByLang((prev) => ({ ...prev, [lang]: { ...prev[lang], [roomId]: v } })));

  return (
    <div className="flex w-full flex-col gap-6 rounded-[12px] border border-[#ececed] bg-white p-4 text-left text-sm sm:p-5">
      {!editing ? (
        <div className="flex justify-end">
          <button type="button" onClick={() => setEditing(true)} className="fn-control">
            <Pencil size={14} />
            <span>{lt.edit}</span>
          </button>
        </div>
      ) : null}

      {categories.length > 1 ? (
        <Section title={lt.category}>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button key={c.id} type="button" onClick={() => setActiveId(c.id)} className={cn(CHOICE, activeId === c.id && CHOICE_ON)}>
                {c.name}
              </button>
            ))}
          </div>
        </Section>
      ) : null}

      <Section
        title={`${activeName} ${lt.photos}`}
        hint={editing ? `${lt.hint} (${count} / ${MAX_PHOTOS}). ${lt.formats}` : `${count} / ${MAX_PHOTOS}`}
        action={editing && languages.length > 1 ? (
          <div className="flex gap-1.5" role="group" aria-label={lt.nameLang}>
            {languages.map((l) => (
              <button key={l} type="button" onClick={() => setLang(l)} className={cn(CHOICE, "h-8 px-3", lang === l && CHOICE_ON)}>{l}</button>
            ))}
          </div>
        ) : undefined}
      >
        <input type="file" ref={coverInput} className="hidden" accept={ACCEPT} onChange={pickCover} />
        <input type="file" ref={replaceInput} className="hidden" accept={ACCEPT} onChange={replacePhoto} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <div className="flex min-w-0 flex-col gap-1.5">
            {cover ? (
              <div className={cn("group relative border-2 border-[#00b4cc]", TILE)}>
                <img src={cover} alt={lt.cover} className="h-full w-full object-cover" />
                {editing ? actions(() => coverInput.current?.click(), null, lt.cover) : null}
              </div>
            ) : editing ? (
              <button
                type="button"
                onClick={() => coverInput.current?.click()}
                className={cn("flex cursor-pointer flex-col items-center justify-center gap-1.5 border-2 border-dashed border-[#00b4cc]/60 bg-[#00b4cc]/[0.04] text-[#00808f] transition-colors hover:border-[#00b4cc] hover:bg-[#00b4cc]/[0.08]", TILE)}
              >
                <Plus size={24} />
                <span className="text-[12.5px] font-semibold">{lt.cover}</span>
              </button>
            ) : (
              <div className={cn("flex items-center justify-center border border-dashed border-[#c9d3dc] bg-[#fafbfc] text-[12.5px] text-[#94a3b8]", TILE)}>{lt.noPhotos}</div>
            )}
            <span className="flex h-9 items-center text-[13px] font-semibold text-[#14234b]">
              {lt.cover}<span className="ml-0.5 text-[#e5484d]">*</span>
            </span>
          </div>

          {saved.map((room, i) => (
            <div key={room.id} className="flex min-w-0 flex-col gap-1.5">
              <div className={cn("group relative border border-[#e6ebf0]", TILE)}>
                <img src={imageUrl(room.imageUrl)} alt={room.name || `${i + 1}`} className="h-full w-full object-cover" />
                {editing ? actions(() => openReplace({ roomId: room.id }), () => setRemoved((prev) => new Set(prev).add(room.id)), room.name || `${i + 1}`) : null}
              </div>
              {editing ? nameField(savedName(room.id, room.name || ""), (v) => setSavedName(room.id, v), `${room.name || i + 1}`) : caption(room.name)}
            </div>
          ))}

          {editing ? fresh.map((p, i) => (
            <div key={p.key} className="flex min-w-0 flex-col gap-1.5">
              <div className={cn("group relative border border-[#00b4cc]/50", TILE)}>
                <img src={p.preview} alt={p.name || `${i + 1}`} className="h-full w-full object-cover" />
                {actions(() => openReplace({ key: p.key }), () => dropNew(p.key), p.name || `${i + 1}`)}
              </div>
              {nameField(p.name, (v) => setAdded((prev) => prev.map((x) => (x.key === p.key ? { ...x, name: v } : x))), `${lt.name} ${i + 1}`)}
            </div>
          )) : null}

          {editing && count < MAX_PHOTOS ? (
            <div className="flex min-w-0 flex-col gap-1.5">
              <label className={cn("flex cursor-pointer flex-col items-center justify-center gap-1.5 border border-dashed border-[#c9d3dc] bg-[#fafbfc] text-[#476c8c] transition-colors hover:border-[#00b4cc] hover:bg-[#00b4cc]/[0.04] hover:text-[#00b4cc] focus-within:border-[#00b4cc]", TILE)}>
                <input type="file" multiple accept={ACCEPT} onChange={addPhotos} className="sr-only" />
                <Plus size={24} />
                <span className="text-[12.5px] font-medium">{lt.add}</span>
              </label>
              <span className="h-9" aria-hidden />
            </div>
          ) : null}
        </div>
      </Section>

      {editing ? <StepFooter resetLabel={lt.cancel} nextLabel={lt.save} onReset={reset} onNext={save} busy={busy} idle={!dirty} /> : null}
    </div>
  );
}
