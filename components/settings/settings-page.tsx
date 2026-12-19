'use client'

import { useState, useRef, useEffect } from 'react'
import { useObjectUrl } from '@/lib/hooks/use-object-url'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import {
  Bell, CreditCard, Shield, Building2,
  Eye, EyeOff, Plus, Trash2, ChevronDown, Check,
  Camera, Upload, Globe, GripVertical, Film, CalendarCheck, Pencil, Loader2, X,
  Scale, PhoneCall, Ban
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCancellationReasons, CancelReason } from '@/lib/query/use-cancellation-reasons'
import { ConfirmDeleteModal } from '../gyms/modals/confirm-delete-modal'
import { SuccessAnimationModal } from '../ui/success-animation-modal'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getRawRoles, createRole, deleteRole } from '@/modules/customers'
import { toast } from 'sonner'

import { LegalDocumentsTab } from '../legal/legal-documents-tab'
import { ContactDetailsPage } from '../contact-details/contact-details-page'
import CancellationReasonsMain from '../cancellation-reasons/cancellation-reasons-main'
import LanguagesMain from '../languages/languages-main'

// ─── Tab config ───────────────────────────────────────────────────────────────

const TABS = [
  { key: 'legal',         label: 'Hüquqi sənədlər',    icon: Scale        },
  { key: 'contact',       label: 'Əlaqə məlumatları',  icon: PhoneCall    },
  { key: 'cancellation',  label: 'Ləğv səbəbləri',     icon: Ban          },
  { key: 'languages',     label: 'Dillər',             icon: Globe        },
  { key: 'roles',         label: 'Rollar',             icon: Shield       },
] as const

type TabKey = typeof TABS[number]['key']

// ─── Roles data ───────────────────────────────────────────────────────────────

const PERMISSIONS = [
  'Müştərilər',
  'Zallar',
  'Ödənişlər',
  'Abunəlik',
  'Hesabatlar',
  'Reytinqlər',
  'Mağazalar',
  'Tənzimləmələr',
] as const

const INITIAL_ROLES = [
  { id: 'r1', name: 'Super Admin', perms: new Set(PERMISSIONS)                                              },
  { id: 'r2', name: 'Admin',       perms: new Set(['Müştərilər','Zallar','Ödənişlər','Abunəlik','Hesabatlar','Reytinqlər','Mağazalar'] as const) },
  { id: 'r3', name: 'Mühasib',     perms: new Set(['Ödənişlər','Hesabatlar'] as const)                      },
  { id: 'r4', name: 'Dəstək',      perms: new Set(['Müştərilər','Reytinqlər'] as const)                     },
]

type PermName = typeof PERMISSIONS[number]

interface Role { id: string; name: string; perms: Set<PermName> }

// ─── Main ─────────────────────────────────────────────────────────────────────

export function SettingsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()
  const tabParam = searchParams.get('tab')

  const [activeTab, setActiveTabState] = useState<TabKey>(
    (tabParam as TabKey) || 'legal'
  )

  useEffect(() => {
    if (tabParam && tabParam !== activeTab && TABS.some(t => t.key === tabParam)) {
      setActiveTabState(tabParam as TabKey)
    }
  }, [tabParam, activeTab])

  const setActiveTab = (tabKey: TabKey) => {
    setActiveTabState(tabKey)
    const params = new URLSearchParams(searchParams.toString())
    params.set('tab', tabKey)
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  return (
    <div className="flex flex-col gap-6 pb-10 font-sans w-full">
      {/* Title */}
      <div className="w-full flex items-center justify-between border-b border-[#ececed] pb-3">
        <h1 className="text-[20px] font-bold text-[#101828] tracking-tight">Tənzimləmələr</h1>
      </div>

      {/* STRETCHED TABS */}
      <div className="w-full border-b border-[#ececed]">
        <nav className="-mb-px flex w-full overflow-x-auto no-scrollbar" aria-label="Tənzimləmələr bölmələri">
          {TABS.map((tab) => {
            const Icon = tab.icon
            const active = activeTab === tab.key
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'flex-1 min-w-[130px] border-b-[3px] pb-3 text-[13px] font-bold transition-all duration-200 whitespace-nowrap tracking-wide text-center flex items-center justify-center gap-2',
                  active
                    ? 'border-[#00B4CC] text-[#101828]'
                    : 'border-transparent text-slate-400 hover:text-slate-600 hover:border-slate-200',
                )}
                aria-current={active ? 'page' : undefined}
              >
                <Icon size={14} className="shrink-0" />
                {tab.label}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Tab Content Box */}
      <div className="w-full min-h-[500px]">
        {activeTab === 'legal'         && <LegalDocumentsTab />}
        {activeTab === 'contact'       && <ContactDetailsPage isTab={true} />}
        {activeTab === 'cancellation'  && <CancellationReasonsMain isTab={true} />}
        {activeTab === 'languages'     && <LanguagesMain isTab={true} />}
        {activeTab === 'roles'         && <RolesTab />}
      </div>
    </div>
  )
}

// ─── Section wrapper ──────────────────────────────────────────────────────────

function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card p-6 flex flex-col gap-5">
      {title && <h2 className="text-sm font-semibold text-foreground">{title}</h2>}
      {children}
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      {children}
    </div>
  )
}

function TextInput({ value, onChange, placeholder, type = 'text' }: {
  value: string; onChange: (v: string) => void; placeholder?: string; type?: string
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-[#00B4CC] transition-colors"
    />
  )
}

function SaveButton({ onClick }: { onClick?: () => void }) {
  return (
    <div className="flex justify-end pt-2">
      <button
        onClick={onClick}
        className="rounded-lg bg-[#00B4CC] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#008799] transition-colors"
      >
        Yadda saxla
      </button>
    </div>
  )
}

// ─── Toggle switch ────────────────────────────────────────────────────────────

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00B4CC]',
        checked ? 'bg-[#00B4CC]' : 'bg-border',
      )}
    >
      <span
        className={cn(
          'pointer-events-none block h-5 w-5 rounded-full bg-white shadow-lg ring-0 transition-transform duration-200',
          checked ? 'translate-x-5' : 'translate-x-0',
        )}
      />
    </button>
  )
}

// ─── 1. Profile tab ───────────────────────────────────────────────────────────

function ProfileTab() {
  const [name,        setName]        = useState('Admin Sahibi')
  const [email,       setEmail]       = useState('admin@fitnest.az')
  const [phone,       setPhone]       = useState('+994 50 000 00 00')
  const [avatarFile,  setAvatarFile]  = useState<File | null>(null)
  const avatar = useObjectUrl(avatarFile)
  const [oldPass,     setOldPass]     = useState('')
  const [newPass,     setNewPass]     = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [showOld,     setShowOld]     = useState(false)
  const [showNew,     setShowNew]     = useState(false)
  const [showConf,    setShowConf]    = useState(false)
  const avatarRef = useRef<HTMLInputElement>(null)

  return (
    <div className="flex flex-col gap-4">
      <Section title="Şəxsi məlumatlar">
        <div className="flex items-center gap-4">
          <div className="relative">
            <div className="h-16 w-16 overflow-hidden rounded-full border-2 border-border bg-secondary flex items-center justify-center">
              {avatar
                ? <img src={avatar} alt="Avatar" className="h-full w-full object-cover" />
                : <span className="text-lg font-bold text-[#00B4CC]">AS</span>}
            </div>
            <button
              onClick={() => avatarRef.current?.click()}
              className="absolute bottom-0 right-0 flex h-5 w-5 items-center justify-center rounded-full bg-[#00B4CC] text-white hover:bg-[#008799] transition-colors"
              aria-label="Avatar dəyiş"
            >
              <Camera size={10} />
            </button>
            <input ref={avatarRef} type="file" accept="image/*" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) setAvatarFile(f) }} />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">{name}</p>
            <p className="text-xs text-muted-foreground">{email}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Field label="Ad Soyad">
            <TextInput value={name} onChange={setName} placeholder="Ad Soyad" />
          </Field>
          <Field label="Telefon">
            <TextInput value={phone} onChange={setPhone} placeholder="+994 00 000 00 00" />
          </Field>
        </div>
        <Field label="Email">
          <TextInput value={email} onChange={setEmail} placeholder="email@domain.com" type="email" />
        </Field>
        <SaveButton />
      </Section>

      <Section title="Şifrə dəyiş">
        <Field label="Köhnə şifrə">
          <div className="relative">
            <input type={showOld ? 'text' : 'password'} value={oldPass} onChange={(e) => setOldPass(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-border bg-background px-3 py-2.5 pr-10 text-sm outline-none focus:border-[#00B4CC] transition-colors" />
            <button onClick={() => setShowOld(!showOld)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={showOld ? 'Gizlət' : 'Göstər'}>
              {showOld ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Yeni şifrə">
            <div className="relative">
              <input type={showNew ? 'text' : 'password'} value={newPass} onChange={(e) => setNewPass(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 pr-10 text-sm outline-none focus:border-[#00B4CC] transition-colors" />
              <button onClick={() => setShowNew(!showNew)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </Field>
          <Field label="Təkrar şifrə">
            <div className="relative">
              <input type={showConf ? 'text' : 'password'} value={confirmPass} onChange={(e) => setConfirmPass(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-border bg-background px-3 py-2.5 pr-10 text-sm outline-none focus:border-[#00B4CC] transition-colors" />
              <button onClick={() => setShowConf(!showConf)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {showConf ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </Field>
        </div>
        <SaveButton />
      </Section>
    </div>
  )
}

// ─── 2b. Website content tab ─────────────────────────────────────────────────

type MediaType = 'image' | 'video' | 'gif'

interface HeroMedia { type: MediaType; url: string }

interface HowSection {
  id: string
  title: string
  body: string
  imageUrl: string | null
}

const MEDIA_TYPES: { value: MediaType; label: string }[] = [
  { value: 'image', label: 'Şəkil (JPG/PNG)' },
  { value: 'video', label: 'Video (MP4)'      },
  { value: 'gif',   label: 'GIF'              },
]

function WebsiteTab() {
  const [heroFile,     setHeroFile]     = useState<{ type: MediaType; file: File } | null>(null)
  const heroUrl = useObjectUrl(heroFile?.file)
  const heroMedia: HeroMedia | null = heroFile && heroUrl ? { type: heroFile.type, url: heroUrl } : null
  const [mediaType,    setMediaType]    = useState<MediaType>('video')
  const [heroTitle,    setHeroTitle]    = useState('Sağlamlığa gedən yol — FitNest')
  const [heroSubtitle, setHeroSubtitle] = useState('FitNest istifadəçilərə yaxınlıqdakı fitness mərkəzlərini tapmaq, uyğun abunə seçmək və QR sistemi ilə məşqə başlamaq imkanı yaradır.')
  const [sections,     setSections]     = useState<HowSection[]>([
    { id: 's1', title: 'QR kodu oxudun və məşqə başlayın.', body: 'Zallarımızda yerləşdirilmiş xüsusi QR kodları Fitnest mobil tətbiqindən oxudaraq gediş\'inizi təsdiqləyin.', imageUrl: null },
  ])
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const logoUrl = useObjectUrl(logoFile)

  const heroFileRef = useRef<HTMLInputElement>(null)
  const logoRef     = useRef<HTMLInputElement>(null)

  function handleHeroFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setHeroFile({ type: mediaType, file })
    e.target.value = ''
  }

  function addSection() {
    setSections((p) => [...p, { id: `s${Date.now()}`, title: '', body: '', imageUrl: null }])
  }

  // Section images are blob URLs made here: revoke one when replaced or removed, all on unmount.
  const sectionsRef = useRef(sections)
  sectionsRef.current = sections
  useEffect(() => () => sectionsRef.current.forEach((s) => s.imageUrl && URL.revokeObjectURL(s.imageUrl)), [])
  const revokeSectionImage = (id: string) => {
    const old = sectionsRef.current.find((s) => s.id === id)?.imageUrl
    if (old) URL.revokeObjectURL(old)
  }

  function removeSection(id: string) {
    revokeSectionImage(id)
    setSections((p) => p.filter((s) => s.id !== id))
  }

  function updateSection(id: string, field: keyof Omit<HowSection, 'id'>, value: string | null) {
    if (field === 'imageUrl') revokeSectionImage(id)
    setSections((p) => p.map((s) => s.id === id ? { ...s, [field]: value } : s))
  }

  function handleSectionImage(id: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    updateSection(id, 'imageUrl', URL.createObjectURL(file))
    e.target.value = ''
  }

  return (
    <div className="flex flex-col gap-4">

      {/* ── Logo ── */}
      <Section title="Logo">
        <input ref={logoRef} type="file" accept="image/*" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) setLogoFile(f) }} />
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-32 items-center justify-center rounded-xl border border-border bg-secondary overflow-hidden">
            {logoUrl
              ? <img src={logoUrl} alt="Logo önizləmə" className="max-h-full max-w-full object-contain p-2" />
              : <span className="text-xs text-muted-foreground">Logo yoxdur</span>}
          </div>
          <div className="flex flex-col gap-2">
            <button onClick={() => logoRef.current?.click()}
              className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:border-[#00B4CC] hover:text-[#00B4CC] transition-colors">
              <Upload size={14} /> Logo yüklə
            </button>
            {logoUrl && (
              <button onClick={() => setLogoFile(null)} className="text-xs text-red-500 hover:text-red-600 transition-colors">
                Sil
              </button>
            )}
          </div>
        </div>
        <SaveButton />
      </Section>

      {/* ── Hero section ── */}
      <Section title="Hero bölməsi (saytın yuxarı hissəsi)">

        {/* Media type selector */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Media növü</label>
          <div className="flex gap-2">
            {MEDIA_TYPES.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setMediaType(m.value)}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors',
                  mediaType === m.value
                    ? 'border-[#00B4CC] bg-[#00B4CC]/5 text-[#00B4CC]'
                    : 'border-border text-muted-foreground hover:border-[#00B4CC]/50',
                )}
              >
                <Film size={12} />
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Upload zone */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">
            Arxa fon {mediaType === 'video' ? 'video' : mediaType === 'gif' ? 'GIF' : 'şəkil'}
          </label>
          <input
            ref={heroFileRef}
            type="file"
            accept={mediaType === 'video' ? 'video/mp4,video/webm' : mediaType === 'gif' ? 'image/gif' : 'image/jpeg,image/png'}
            className="hidden"
            onChange={handleHeroFile}
          />

          {heroMedia ? (
            <div className="relative overflow-hidden rounded-xl border border-border bg-black" style={{ aspectRatio: '16/5' }}>
              {heroMedia.type === 'video'
                ? <video src={heroMedia.url} autoPlay muted loop playsInline className="h-full w-full object-cover" />
                : <img src={heroMedia.url} alt="Hero arxa fon" className="h-full w-full object-cover" />}
              <div className="absolute inset-0 bg-black/40 flex items-end p-4 gap-2">
                <button
                  onClick={() => heroFileRef.current?.click()}
                  className="rounded-lg bg-white/20 backdrop-blur-sm border border-white/30 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/30 transition-colors"
                >
                  Dəyiş
                </button>
                <button
                  onClick={() => setHeroFile(null)}
                  className="rounded-lg bg-red-500/80 backdrop-blur-sm px-3 py-1.5 text-xs font-medium text-white hover:bg-red-600/80 transition-colors"
                >
                  Sil
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => heroFileRef.current?.click()}
              className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-card hover:border-[#00B4CC] hover:bg-[#00B4CC]/5 transition-colors"
              style={{ aspectRatio: '16/5' }}
            >
              <Upload size={24} className="text-muted-foreground" />
              <span className="text-sm font-medium text-muted-foreground">
                {mediaType === 'video' ? 'MP4 / WebM yüklə' : mediaType === 'gif' ? 'GIF yüklə' : 'JPG / PNG yüklə'}
              </span>
              <span className="text-xs text-muted-foreground">Klikləyin və ya sürüşdürün</span>
            </button>
          )}
        </div>

        {/* Hero texts */}
        <Field label="Əsas başlıq">
          <TextInput value={heroTitle} onChange={setHeroTitle} placeholder="Sağlamlığa gedən yol — FitNest" />
        </Field>
        <Field label="Alt mətn">
          <textarea
            value={heroSubtitle}
            onChange={(e) => setHeroSubtitle(e.target.value)}
            rows={3}
            placeholder="Saytı təsvir edən qısa cümlə..."
            className="resize-none rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-[#00B4CC] transition-colors leading-relaxed"
          />
        </Field>
        <SaveButton />
      </Section>

      {/* ── "Necə İşləyir" sections ── */}
      <Section title='"Necə İşləyir?" bölmələri'>
        <div className="flex flex-col gap-4">
          {sections.map((sec, idx) => (
            <HowSectionCard
              key={sec.id}
              section={sec}
              index={idx}
              onUpdate={updateSection}
              onRemove={removeSection}
              onImageUpload={handleSectionImage}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={addSection}
          className="flex items-center gap-2 self-start rounded-lg border border-dashed border-[#00B4CC] px-4 py-2 text-sm font-medium text-[#00B4CC] hover:bg-[#00B4CC]/5 transition-colors"
        >
          <Plus size={14} /> Yeni bölmə əlavə et
        </button>
        <SaveButton />
      </Section>
    </div>
  )
}

function HowSectionCard({
  section, index, onUpdate, onRemove, onImageUpload,
}: {
  section: HowSection
  index: number
  onUpdate: (id: string, field: keyof Omit<HowSection, 'id'>, value: string | null) => void
  onRemove: (id: string) => void
  onImageUpload: (id: string, e: React.ChangeEvent<HTMLInputElement>) => void
}) {
  const imgRef = useRef<HTMLInputElement>(null)

  return (
    <div className="rounded-xl border border-border bg-background p-4 flex gap-4">
      {/* Drag handle + number */}
      <div className="flex flex-col items-center gap-1 pt-1">
        <GripVertical size={14} className="text-muted-foreground cursor-grab" />
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#00B4CC] text-[10px] font-bold text-white">
          {index + 1}
        </span>
      </div>

      {/* Fields */}
      <div className="flex flex-1 flex-col gap-3">
        <Field label="Başlıq">
          <TextInput
            value={section.title}
            onChange={(v) => onUpdate(section.id, 'title', v)}
            placeholder="QR kodu oxudun və məşqə başlayın."
          />
        </Field>
        <Field label="Mətn">
          <textarea
            value={section.body}
            onChange={(e) => onUpdate(section.id, 'body', e.target.value)}
            rows={3}
            placeholder="Bu bölmənin izahat mətni..."
            className="resize-none rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground outline-none focus:border-[#00B4CC] transition-colors leading-relaxed"
          />
        </Field>
      </div>

      {/* Image upload */}
      <div className="flex flex-col items-center gap-2 shrink-0">
        <input ref={imgRef} type="file" accept="image/*" className="hidden" onChange={(e) => onImageUpload(section.id, e)} />
        <button
          type="button"
          onClick={() => imgRef.current?.click()}
          className="flex h-24 w-24 flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-border bg-card hover:border-[#00B4CC] transition-colors group"
          aria-label="Bölmə şəkli yüklə"
        >
          {section.imageUrl ? (
            <img src={section.imageUrl} alt={`Bölmə ${index + 1} şəkli`} className="h-full w-full object-cover" />
          ) : (
            <div className="flex flex-col items-center gap-1">
              <Upload size={16} className="text-muted-foreground group-hover:text-[#00B4CC] transition-colors" />
              <span className="text-[9px] text-muted-foreground group-hover:text-[#00B4CC] transition-colors">Şəkil</span>
            </div>
          )}
        </button>
        {section.imageUrl && (
          <button
            type="button"
            onClick={() => onUpdate(section.id, 'imageUrl', null)}
            className="text-[10px] text-red-500 hover:text-red-600 transition-colors"
          >
            Sil
          </button>
        )}
      </div>

      {/* Remove */}
      <button
        type="button"
        onClick={() => onRemove(section.id)}
        className="self-start rounded-lg border border-border p-1.5 text-muted-foreground hover:border-red-400 hover:text-red-500 transition-colors"
        aria-label="Bölməni sil"
      >
        <Trash2 size={14} />
      </button>
    </div>
  )
}

// ─── 3. Company tab ───────────────────────────────────────────────────────────

function CompanyTab() {
  const [companyName, setCompanyName] = useState('FitNest')
  const [about,       setAbout]       = useState('FitNest — Azərbaycanın ən böyük fitnes idarəetmə platformasıdır.')
  const [address,     setAddress]     = useState('Bakı, Nərimanov r., Əliağa Vahid küç. 14')
  const [phone,       setPhone]       = useState('+994 12 000 00 00')
  const [email,       setEmail]       = useState('info@fitnest.az')
  const [website,     setWebsite]     = useState('https://fitnest.az')
  const [instagram,   setInstagram]   = useState('@fitnest.az')
  const [facebook,    setFacebook]    = useState('fitnest.az')

  return (
    <div className="flex flex-col gap-4">
      <Section title="Şirkət haqqında">
        <Field label="Şirkət adı">
          <TextInput value={companyName} onChange={setCompanyName} placeholder="FitNest" />
        </Field>
        <Field label="Haqqında mətni">
          <textarea value={about} onChange={(e) => setAbout(e.target.value)} rows={4}
            placeholder="Şirkət haqqında qısa məlumat..."
            className="resize-none rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-[#00B4CC] transition-colors leading-relaxed" />
        </Field>
        <SaveButton />
      </Section>

      <Section title="Əlaqə məlumatları">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Ünvan">
            <TextInput value={address} onChange={setAddress} placeholder="Şəhər, küçə..." />
          </Field>
          <Field label="Telefon">
            <TextInput value={phone} onChange={setPhone} placeholder="+994 00 000 00 00" />
          </Field>
          <Field label="Email">
            <TextInput value={email} onChange={setEmail} placeholder="info@domain.com" type="email" />
          </Field>
          <Field label="Vebsayt">
            <TextInput value={website} onChange={setWebsite} placeholder="https://..." />
          </Field>
        </div>
        <SaveButton />
      </Section>

      <Section title="Sosial şəbəkələr">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Instagram">
            <TextInput value={instagram} onChange={setInstagram} placeholder="@username" />
          </Field>
          <Field label="Facebook">
            <TextInput value={facebook} onChange={setFacebook} placeholder="page-name" />
          </Field>
        </div>
        <SaveButton />
      </Section>
    </div>
  )
}

// ─── 4. Notifications tab ────────────────────────────────────────────────────

const NOTIF_ITEMS = [
  { key: 'new_customer',   label: 'Yeni müştəri qeydiyyatı',     group: 'Müştərilər'  },
  { key: 'customer_bday',  label: 'Müştəri ad günü',              group: 'Müştərilər'  },
  { key: 'payment_done',   label: 'Ödəniş uğurla tamamlandı',     group: 'Ödənişlər'   },
  { key: 'payment_fail',   label: 'Ödəniş uğursuz oldu',          group: 'Ödənişlər'   },
  { key: 'sub_expire',     label: 'Abunəlik bitmək üzrədir',      group: 'Abunəlik'    },
  { key: 'new_review',     label: 'Yeni reytinq/şərh daxil oldu', group: 'Reytinqlər'  },
  { key: 'low_rating',     label: 'Aşağı reytinq alındı',         group: 'Reytinqlər'  },
  { key: 'system_update',  label: 'Sistem yeniləməsi',            group: 'Sistem'      },
]

function NotificationsTab() {
  const [states, setStates] = useState<Record<string, { push: boolean; email: boolean }>>(
    Object.fromEntries(NOTIF_ITEMS.map((i) => [i.key, { push: true, email: false }])),
  )

  const groups = [...new Set(NOTIF_ITEMS.map((i) => i.group))]

  function toggle(key: string, channel: 'push' | 'email') {
    setStates((s) => ({ ...s, [key]: { ...s[key], [channel]: !s[key][channel] } }))
  }

  return (
    <Section title="Bildiriş parametrləri">
      <div className="overflow-hidden rounded-lg border border-border">
        <div className="grid grid-cols-[1fr_80px_80px] border-b border-border bg-secondary px-4 py-2.5">
          <span className="text-xs font-semibold text-foreground">Bildiriş</span>
          <span className="text-center text-xs font-semibold text-foreground">Push</span>
          <span className="text-center text-xs font-semibold text-foreground">Email</span>
        </div>
        {groups.map((group) => (
          <div key={group}>
            <div className="bg-[#00B4CC]/5 px-4 py-1.5 border-b border-border">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#00B4CC]">{group}</span>
            </div>
            {NOTIF_ITEMS.filter((i) => i.group === group).map((item) => (
              <div key={item.key} className="grid grid-cols-[1fr_80px_80px] items-center border-b border-border px-4 py-3 last:border-0">
                <span className="text-sm text-foreground">{item.label}</span>
                <div className="flex justify-center">
                  <Toggle checked={states[item.key].push}  onChange={() => toggle(item.key, 'push')}  />
                </div>
                <div className="flex justify-center">
                  <Toggle checked={states[item.key].email} onChange={() => toggle(item.key, 'email')} />
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
      <SaveButton />
    </Section>
  )
}

// ─── 5. Payment tab ──────────────────────────────────────────────────────────

const CURRENCIES = ['AZN', 'USD', 'EUR', 'TRY', 'RUB']
const PAYMENT_METHODS = [
  { key: 'cash',    label: 'Nağd ödəniş'   },
  { key: 'card',    label: 'Bank kartı'     },
  { key: 'online',  label: 'Onlayn ödəniş' },
  { key: 'qr',      label: 'QR ödəniş'     },
  { key: 'wallet',  label: 'Elektron cüzdan'},
]

function PaymentTab() {
  const [currency,     setCurrency]     = useState('AZN')
  const [currOpen,     setCurrOpen]     = useState(false)
  const [taxRate,      setTaxRate]      = useState('18')
  const [methods,      setMethods]      = useState(new Set(['cash', 'card']))
  const [invoicePrefix, setInvoicePrefix] = useState('FN-')

  function toggleMethod(key: string) {
    setMethods((prev) => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <Section title="Ödəniş parametrləri">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Valyuta">
            <div className="relative">
              <button
                onClick={() => setCurrOpen(!currOpen)}
                className="flex w-full items-center justify-between rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground hover:border-[#00B4CC] transition-colors"
              >
                {currency}
                <ChevronDown size={14} className={cn('transition-transform', currOpen && 'rotate-180')} />
              </button>
              {currOpen && (
                <div className="absolute left-0 top-full z-20 mt-1 w-full rounded-lg border border-border bg-card shadow-lg overflow-hidden">
                  {CURRENCIES.map((c) => (
                    <button key={c} onClick={() => { setCurrency(c); setCurrOpen(false) }}
                      className={cn('flex w-full items-center justify-between px-3 py-2 text-sm hover:bg-secondary transition-colors',
                        currency === c ? 'text-[#00B4CC] font-semibold' : 'text-foreground')}>
                      {c}
                      {currency === c && <Check size={12} />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Field>
          <Field label="ƏDV dərəcəsi (%)">
            <TextInput value={taxRate} onChange={setTaxRate} placeholder="18" type="number" />
          </Field>
        </div>
        <Field label="Faktura prefiksi">
          <TextInput value={invoicePrefix} onChange={setInvoicePrefix} placeholder="FN-" />
        </Field>
        <SaveButton />
      </Section>

      <Section title="Ödəniş metodları">
        <div className="flex flex-col gap-2">
          {PAYMENT_METHODS.map((m) => (
            <label key={m.key}
              className={cn(
                'flex cursor-pointer items-center justify-between rounded-xl border px-4 py-3 transition-colors',
                methods.has(m.key) ? 'border-[#00B4CC] bg-[#00B4CC]/5' : 'border-border bg-card hover:border-[#00B4CC]/50',
              )}>
              <span className="text-sm font-medium text-foreground">{m.label}</span>
              <Toggle checked={methods.has(m.key)} onChange={() => toggleMethod(m.key)} />
            </label>
          ))}
        </div>
        <SaveButton />
      </Section>
    </div>
  )
}

// ─── 6. Roles tab ─────────────────────────────────────────────────────────────

function RolesTab() {
  const queryClient = useQueryClient()
  const [newRoleName, setNewRoleName] = useState('')
  const [roleToDelete, setRoleToDelete] = useState<{ id: number; name: string } | null>(null)
  const [animModal, setAnimModal] = useState<{ isOpen: boolean; message: string; type: 'success' | 'error' }>({
    isOpen: false,
    message: '',
    type: 'success',
  })

  const { data: roles = [], isLoading, isError } = useQuery({
    queryKey: ['admin-roles-raw'],
    queryFn: getRawRoles,
  })

  const createMutation = useMutation({
    mutationFn: createRole,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-roles-raw'] })
      setAnimModal({ isOpen: true, message: "Rol uğurla yaradıldı!", type: 'success' })
      setNewRoleName('')
    },
    onError: (err: any) => {
      setAnimModal({ isOpen: true, message: err?.message || "Rolu yaratmaq mümkün olmadı", type: 'error' })
    }
  })

  const deleteMutation = useMutation({
    mutationFn: deleteRole,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-roles-raw'] })
      setRoleToDelete(null)
      setAnimModal({ isOpen: true, message: "Rol uğurla silindi!", type: 'success' })
    },
    onError: (err: any) => {
      setRoleToDelete(null)
      setAnimModal({ isOpen: true, message: err?.message || "Rolu silmək mümkün olmadı", type: 'error' })
    }
  })

  function handleAddRole() {
    const name = newRoleName.trim()
    if (!name) return
    createMutation.mutate(name)
  }

  return (
    <Section title="Rol idarəsi">
      {/* Add role */}
      <div className="flex gap-2">
        <input
          value={newRoleName}
          onChange={(e) => setNewRoleName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !createMutation.isPending && handleAddRole()}
          placeholder="Yeni rol adı..."
          className="flex-1 rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-[#00B4CC] transition-colors"
          disabled={createMutation.isPending}
        />
        <button
          onClick={handleAddRole}
          disabled={!newRoleName.trim() || createMutation.isPending}
          className="flex items-center gap-1.5 rounded-lg bg-[#00B4CC] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#008799] disabled:opacity-40 transition-colors"
        >
          {createMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus size={14} />
          )} 
          Əlavə et
        </button>
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground py-4">Yüklənir...</div>
      ) : isError ? (
        <div className="text-sm text-red-500 py-4">Rollar yüklənərkən xəta baş verdi.</div>
      ) : (
        <div className="fn-table mt-4">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary">
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-foreground w-1/4">ID</th>
                <th className="px-4 py-2.5 text-left text-xs font-semibold text-foreground">Rol adı</th>
                <th className="px-4 py-2.5 text-right text-xs font-semibold text-foreground w-24">Əməliyyat</th>
              </tr>
            </thead>
            <tbody>
              {roles.map((r, ri) => (
                <tr key={r.id} className={cn('border-b border-border last:border-0', ri % 2 === 0 ? 'bg-card' : 'bg-secondary/40')}>
                  <td className="px-4 py-2.5 text-sm text-foreground">{r.id}</td>
                  <td className="px-4 py-2.5 text-sm font-medium text-foreground">{r.name}</td>
                  <td className="px-4 py-2.5 text-right">
                    {r.name !== 'ROLE_ADMIN' && r.name !== 'ROLE_SUPER_ADMIN' && r.name !== 'ADMIN' && (
                      <button
                        onClick={() => setRoleToDelete({ id: r.id, name: r.name })}
                        className="text-red-400 hover:text-red-600 transition-colors p-1"
                        title="Rolu sil"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Delete confirmation modal */}
      {roleToDelete && (
        <ConfirmDeleteModal
          name={roleToDelete.name}
          onConfirm={() => deleteMutation.mutate(roleToDelete.id)}
          onCancel={() => setRoleToDelete(null)}
          isLoading={deleteMutation.isPending}
        />
      )}

      {/* Success/Error animation modal */}
      <SuccessAnimationModal
        isOpen={animModal.isOpen}
        onClose={() => setAnimModal(prev => ({ ...prev, isOpen: false }))}
        message={animModal.message}
        type={animModal.type}
      />
    </Section>
  )
}



