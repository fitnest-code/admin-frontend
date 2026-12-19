'use client'

import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { ArrowLeft, ChevronDown, Check, ChevronLeft, ChevronRight, QrCode, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDeleteModal } from './modals/confirm-delete-modal'
import { StatusSwitch } from '@/components/ui/status-switch'
import { useToggleGymStatus } from '@/modules/gyms'
import Image from 'next/image'
import { cn } from '@/lib/utils'
import { GYM_TABS, type Gym } from '@/lib/gyms-data'
import { StepInfo } from './wizard/step-info'
import { StepTrainers } from './wizard/step-trainers'
import { StepAdmins } from './wizard/step-admins'
import { StepAddress } from './wizard/step-address'
import { StepImages } from './wizard/step-images'
import { StepPlans } from './wizard/step-plans'
import { StepWorkingHours } from './wizard/step-working-hours'

import { InfoTab } from './dashboard/info-tab'
import { TrainersTab } from './dashboard/trainers-tab'
import { AdminsTab } from './dashboard/admins-tab'
import { PlansTab } from './dashboard/plans-tab'
import { ReviewsTab } from './dashboard/reviews-tab'
import ReservationsTab from './dashboard/reservations-tab'
import LessonHoursTab from './dashboard/lesson-hours-tab'
import { ImagesTab } from './dashboard/images-tab'

import { useDeleteGym } from '@/lib/query/gym-query'

import { AnalitikaTab } from '@/components/zallar/tabs/analitika-tab'
import { ZalWorkHoursTab } from '@/components/zallar/tabs/zal-work-hours-tab'
import { StepNavigationWarningModal } from './modals/step-navigation-warning-modal'
import { ExitConfirmationModal } from './modals/exit-confirmation-modal'
import { useGymStore } from '@/lib/store/gym-store'
import { useT } from '@/lib/i18n'
import { useAuthStore } from '@/lib/store/auth-store'
import { apiGet } from '@/lib/api/client'
import { GymQrModal } from './modals/gym-qr-modal'
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge'
import { useMembershipEditorState } from '@/lib/membership/editor-state'

const GYM_STATUS_TONE: Record<string, StatusTone> = { ACTIVE: 'success', INACTIVE: 'danger', DRAFT: 'neutral' }

const WIZARD_TABS = [
  { key: 'info', label: 'Zal məlumatları' },
  { key: 'trainers', label: 'Məşqçilər' },
  { key: 'workingHours', label: 'İş saatları' },
  { key: 'address', label: 'Ünvan' },
  { key: 'images', label: 'Şəkillər' },
  { key: 'plans', label: 'Abunəlik / Xidmətlər' },
  { key: 'admins', label: 'Zal Admini' },
]

interface GymDetailProps {
  gym: Gym
  isNew?: boolean
}

export function GymDetail({ gym, isNew = false }: GymDetailProps) {
  const t = useT()
  const { gymId, currentTab, setCurrentTab, resetGym, setGymId, markStepCompleted, completedSteps } = useGymStore()
  const { mutate: deleteGymMutate, isPending: isDeleting } = useDeleteGym()
  const [deleteOpen, setDeleteOpen] = useState(false)
  const toggleStatus = useToggleGymStatus()
  const gymStatus = gym.status?.toUpperCase()

  function handleToggleStatus() {
    if (toggleStatus.isPending) return
    toggleStatus.mutate(
      { id: String(gym.id), enabled: gymStatus !== 'ACTIVE' },
      {
        onSuccess: () => toast.success(t.gyms.statusUpdated),
        onError: () => toast.error(t.gyms.statusUpdateFailed),
      },
    )
  }

  function handleDelete() {
    deleteGymMutate(Number(gym.id), {
      onSuccess: () => {
        setDeleteOpen(false)
        toast.success(t.gyms.deleted)
        router.push('/gyms')
      },
      onError: (error: any) => {
        const data = error?.response?.data?.error
        const deps = data?.details?.dependencies
        toast.error(deps?.length ? `${t.gyms.cannotDeletePrefix}${deps.map((d: any) => d.reason).join(', ')}` : data?.message || error?.message || t.gyms.deleteFailed)
      },
    })
  }
  const router = useRouter()
  const user = useAuthStore((state) => state.user)
  const roleUpper = user?.role?.toUpperCase()
  const isGymAdmin = roleUpper === 'ROLE_GYM_SUPER_ADMIN' || 
                     roleUpper === 'ROLE_GYM_ADMIN' || 
                     roleUpper === 'GYM_SUPER_ADMIN' || 
                     roleUpper === 'GYM_ADMIN'
  const isYogaOrPilates = gym?.categoryName ? [
    'Yoqa', 'Yoga', 'Йога', 'Pilates', 'Пилатес',
    'yoqa', 'yoga', 'йога', 'pilates', 'пилатес',
    'YOQA', 'YOGA', 'ЙОГА', 'PILATES', 'ПИЛАТЕС'
  ].includes(gym.categoryName.trim()) : false
  const visibleTabs = GYM_TABS.filter((tab) => {
    if (!isGymAdmin) return true;
    if (tab.key === 'analitika') return true;
    if (isYogaOrPilates && (tab.key === 'reservations' || tab.key === 'lessonHours')) {
      return true;
    }
    return false;
  });

  const [adminGyms, setAdminGyms] = useState<any[]>([])
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false)
  const [isQrModalOpen, setIsQrModalOpen] = useState(false)
  const closeQr = useCallback(() => setIsQrModalOpen(false), [])

  useEffect(() => {
    if (isGymAdmin) {
      apiGet<any>('/admin/gyms/list').then(res => {
        const items = res?.items || []
        setAdminGyms(items)
      }).catch(console.error)
    }
  }, [isGymAdmin])

  const getTabLabel = (key: string) => {
    switch (key) {
      case 'analitika': return t.gyms.tabAnalitika;
      case 'info': return t.gyms.tabInfo;
      case 'trainers': return t.gyms.tabTrainers;
      case 'plans': return t.gyms.tabPlans;
      case 'admins': return t.gyms.tabAdmins;
      case 'reviews': return t.gyms.tabReviews;
      case 'reservations': return t.gyms.tabReservations;
      case 'lessonHours': return t.gyms.tabLessonHours;
      case 'workingHours': return t.gyms.tabWorkingHours;
      case 'address': return t.gyms.tabAddress;
      case 'images': return t.gyms.tabImages;
      default: return key;
    }
  }

  useEffect(() => {
    // Only update store gymId from props if it's an existing gym (not 'new')
    if (gym?.id && gym.id !== 'new' && gymId !== Number(gym.id)) {
      setGymId(Number(gym.id))
    }
  }, [gym?.id, gymId, setGymId])

  const searchParams = useSearchParams()
  const pathname = usePathname()
  const tabParam = searchParams.get('tab')

  const [activeTab, setActiveTabState] = useState(tabParam || currentTab || (isNew ? 'info' : 'analitika'))
  // A section opened from a link (e.g. ?tab=reviews) can sit past the right edge; bring it into view.
  const activeTabRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    activeTabRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activeTab])
  // One underline that slides to the open section (measured, so it follows label widths and resizes).
  const tabNavRef = useRef<HTMLElement>(null)
  const [indicator, setIndicator] = useState<{ left: number; width: number; animate: boolean } | null>(null)
  useLayoutEffect(() => {
    const nav = tabNavRef.current
    if (!nav) return
    const measure = (animate: boolean) => {
      const el = activeTabRef.current
      setIndicator(el ? { left: el.offsetLeft, width: el.offsetWidth, animate } : null)
    }
    measure(indicator !== null)
    const observer = new ResizeObserver(() => measure(false))
    observer.observe(nav)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-measure when the open section or the set of sections changes
  }, [activeTab, visibleTabs.length, isGymAdmin, isYogaOrPilates])
  const [showExitConfirm, setShowExitConfirm] = useState(false)
  const [showWarning, setShowWarning] = useState(false)

  useEffect(() => {
    if (!tabParam) return
    if (tabParam !== activeTab) setActiveTabState(tabParam)
    if (tabParam !== currentTab) setCurrentTab(tabParam)
  }, [tabParam])

  const setActiveTab = (tabKey: string) => {
    const leavingMembership = !isNew && tabKey !== 'plans' && activeTab === 'plans'
    if (leavingMembership && useMembershipEditorState.getState().dirtyGymId === Number(gym.id)) {
      useMembershipEditorState.getState().requestDiscard(() => setActiveTab(tabKey))
      setCurrentTab('plans')
      return
    }
    setActiveTabState(tabKey)
    setCurrentTab(tabKey)
    const params = new URLSearchParams(searchParams.toString())
    params.set('tab', tabKey)
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  // A ?tab= link (e.g. from the gym payouts report) beats the last tab kept from an earlier visit,
  // including when that saved tab is restored from localStorage after this page has mounted.
  useEffect(() => {
    if (!tabParam) return
    return useGymStore.persist.onFinishHydration(() => useGymStore.getState().setCurrentTab(tabParam))
  }, [tabParam])
  useEffect(() => {
    // Read the live value: the render's copy can still hold the restored tab that the effects above just replaced.
    const wanted = useGymStore.getState().currentTab
    if (wanted && wanted !== activeTab) {
      setActiveTab(wanted)
    }
  }, [currentTab])

  useEffect(() => {
    if (isGymAdmin) {
      const allowed = isYogaOrPilates ? ['analitika', 'reservations', 'lessonHours'] : ['analitika']
      if (!allowed.includes(activeTab)) {
        setActiveTab('analitika')
      }
    }
  }, [isGymAdmin, activeTab, isYogaOrPilates])

  // The wizard never creates anything on the server before "Zalı yarat", so leaving only decides what happens to the local draft.
  const handleKeepDraft = () => router.push('/gyms')
  const handleDiscardDraft = () => {
    resetGym()
    router.push('/gyms')
  }

  const handlePrevGym = () => {
    if (adminGyms.length <= 1) return
    const currentIndex = adminGyms.findIndex((g: any) => String(g.id) === String(gym.id))
    if (currentIndex !== -1) {
      const prevIndex = (currentIndex - 1 + adminGyms.length) % adminGyms.length
      router.push(`/gyms/${adminGyms[prevIndex].id}`)
    }
  }

  const handleNextGym = () => {
    if (adminGyms.length <= 1) return
    const currentIndex = adminGyms.findIndex((g: any) => String(g.id) === String(gym.id))
    if (currentIndex !== -1) {
      const nextIndex = (currentIndex + 1) % adminGyms.length
      router.push(`/gyms/${adminGyms[nextIndex].id}`)
    }
  }

  const WIZARD_STEP_KEYS = WIZARD_TABS.map(t => t.key)

  const goToNext = () => {
    const currentIndex = WIZARD_TABS.findIndex(t => t.key === activeTab)
    // Mark current step as completed
    markStepCompleted(activeTab)
    if (currentIndex < WIZARD_TABS.length - 1) {
      const nextTab = WIZARD_TABS[currentIndex + 1].key
      setActiveTab(nextTab)
      setCurrentTab(nextTab)
      window.scrollTo(0, 0)
    }
  }

  const goToPrevious = () => {
    const currentIndex = WIZARD_TABS.findIndex(t => t.key === activeTab)
    if (currentIndex > 0) {
      const prevTab = WIZARD_TABS[currentIndex - 1].key
      setActiveTab(prevTab)
      setCurrentTab(prevTab)
      window.scrollTo(0, 0)
    }
  }

  const renderTab = () => {
    if (isNew) {
      switch (activeTab) {
        case 'info':
          return <StepInfo onNext={goToNext} />
        case 'trainers':
          return <StepTrainers onNext={goToNext} />
        case 'workingHours':
          return <StepWorkingHours onNext={goToNext} />
        case 'address':
          return <StepAddress onNext={goToNext} />
        case 'images':
          return <StepImages onNext={goToNext} />
        case 'plans':
          return <StepPlans onNext={goToNext} />
        case 'admins':
          return <StepAdmins onComplete={() => {}} />
        default:
          return <StepInfo onNext={goToNext} />
      }
    }

    switch (activeTab) {
      case 'analitika':
        return <AnalitikaTab gymId={gym.id} />
      case 'info':
        return <InfoTab gymId={gym.id} />
      case 'trainers':
        return <TrainersTab />
      case 'workingHours':
        return <ZalWorkHoursTab gymId={gym.id} />
      case 'plans':
        return <PlansTab gym={gym} onWorkHours={() => setActiveTab('workingHours')} />
      case 'images':
        return <ImagesTab />
      case 'reviews':
        return <ReviewsTab gymName={gym.name} />
      case 'reservations':
        return <ReservationsTab />
      case 'lessonHours':
        return <LessonHoursTab />
      case 'admins':
        return <AdminsTab />
      default:
        return <AnalitikaTab gymId={gym.id} />
    }
  }

  if (isNew) {
    const stepIndex = Math.max(0, WIZARD_TABS.findIndex((tab) => tab.key === activeTab))
    return (
      <div className="flex flex-col w-full font-sans">
        {/* Page Header: one row */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (activeTab === 'info' ? setShowExitConfirm(true) : goToPrevious())}
              aria-label={t.gyms.goBack}
              title={t.gyms.goBack}
              className="flex size-8 cursor-pointer items-center justify-center rounded-[6px] text-[#476c8c] transition-colors hover:bg-[#f4f8fa] hover:text-[#14234b]"
            >
              <ArrowLeft size={18} />
            </button>
            <h1 className="text-lg font-semibold text-[#14234b]">{t.gyms.newGym}</h1>
            <span title="Məlumatlar bu cihazda saxlanılır. Zal yalnız son addımda «Zalı yarat» basıldıqda yaradılır." className="rounded-[4px] bg-[#f59e0b]/12 px-2 py-0.5 text-[12px] font-semibold text-[#b45309]">
              Qaralama
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[13px] font-medium text-[#476c8c] tabular-nums">
              {stepIndex + 1} / {WIZARD_TABS.length}
            </span>
            <span className="h-1.5 w-32 overflow-hidden rounded-[2px] bg-[#e6ebf0]" aria-hidden>
              <span className="block h-full bg-[#00b4cc] transition-[width] duration-300" style={{ width: `${((stepIndex + 1) / WIZARD_TABS.length) * 100}%` }} />
            </span>
            <button
              type="button"
              onClick={() => setShowExitConfirm(true)}
              aria-label={t.common.close}
              className="flex size-8 cursor-pointer items-center justify-center rounded-[6px] text-[#476c8c] transition-colors hover:bg-[#f4f8fa] hover:text-[#14234b]"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex flex-col items-start gap-5 lg:flex-row">
          {/* Left Side: Steps */}
          <nav aria-label={t.gyms.newGym} className="w-full shrink-0 overflow-x-auto rounded-[6px] border border-[#e6ebf0] bg-white p-2 lg:sticky lg:top-4 lg:w-[232px]">
            <ol className="flex gap-1 lg:flex-col">
              {WIZARD_TABS.map((tab, index) => {
                const isActive = activeTab === tab.key
                const isCompleted = completedSteps.includes(tab.key)
                const isAccessible = index === 0 || completedSteps.includes(WIZARD_TABS[index - 1].key)
                return (
                  <li key={tab.key} className="shrink-0">
                    <button
                      type="button"
                      disabled={!isAccessible || isActive}
                      aria-current={isActive ? 'step' : undefined}
                      onClick={() => {
                        setActiveTab(tab.key)
                        setCurrentTab(tab.key)
                      }}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-[4px] px-2.5 py-2 text-left text-[13.5px] font-medium transition-colors',
                        isActive && 'bg-[#00b4cc]/10 text-[#14234b]',
                        !isActive && isAccessible && 'cursor-pointer text-[#14234b] hover:bg-[#f4f8fa]',
                        !isAccessible && 'cursor-not-allowed text-[#94a3b8]',
                      )}
                    >
                      <span
                        className={cn(
                          'flex size-7 shrink-0 items-center justify-center rounded-[4px] text-[12px] font-semibold tabular-nums transition-colors',
                          isActive ? 'bg-[#00b4cc] text-white' : isCompleted ? 'bg-[#00b4cc]/15 text-[#007a8a]' : 'bg-[#eef1f4] text-[#94a3b8]',
                        )}
                      >
                        {isCompleted && !isActive ? <Check size={14} strokeWidth={3} /> : index + 1}
                      </span>
                      <span className="whitespace-nowrap lg:whitespace-normal">{getTabLabel(tab.key)}</span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </nav>

          {/* Right Side: Form Content */}
          <div className="w-full min-w-0 flex-1 rounded-[6px] border border-[#e6ebf0] bg-white p-5 md:p-7">
            {renderTab()}
          </div>
        </div>

        {showExitConfirm && <ExitConfirmationModal onKeep={handleKeepDraft} onDiscard={handleDiscardDraft} onCancel={() => setShowExitConfirm(false)} />}
        {showWarning && <StepNavigationWarningModal onClose={() => setShowWarning(false)} />}
      </div>
    )
  }

  return (
    <div className="flex w-full flex-col gap-5 font-sans">
      {/* Header: back, name and QR on the left; gym switcher, delete and status on the right */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {!isGymAdmin && (
            <button
              type="button"
              onClick={() => router.push('/gyms')}
              aria-label={t.gyms.goBack}
              title={t.gyms.goBack}
              className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-[#476c8c] transition-colors hover:bg-[#f4f8fa] hover:text-[#14234b]"
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <h1 className="truncate text-lg font-semibold text-[#14234b]" title={gym.name}>{gym.name}</h1>
          {!isGymAdmin && (
            <button type="button" onClick={() => setIsQrModalOpen(true)} className="fn-control ml-1 shrink-0">
              <QrCode />
              <span>QR kod</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {isGymAdmin && adminGyms.length > 1 && (
            <div className="flex items-center gap-2">
              <div className="relative">
                <button 
                  onClick={() => setIsSwitcherOpen(true)} 
                  className="flex items-center justify-center p-1.5 hover:bg-slate-100 rounded-lg transition-colors outline-none cursor-pointer border border-[#ececed] bg-white shadow-sm"
                  title="Zalı dəyiş"
                >
                  <Image src="/left-right-arrow.svg" width={24} height={24} alt="Switch gym" className="shrink-0" />
                </button>

                {isSwitcherOpen && (
                  <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setIsSwitcherOpen(false)}>
                    <div className="bg-[#fafafa] w-full sm:w-[400px] rounded-t-2xl sm:rounded-2xl p-4 flex flex-col gap-4 animate-in slide-in-from-bottom-8 duration-300 shadow-2xl" onClick={e => e.stopPropagation()}>
                      <div className="text-[16px] font-semibold text-black sm:text-center text-right w-full mb-2">Zallar</div>
                      <div className="flex flex-col gap-2 w-full max-h-[60vh] overflow-y-auto">
                        {adminGyms.map(g => (
                          <button 
                            key={g.id} 
                            onClick={() => { router.push(`/gyms/${g.id}`); setIsSwitcherOpen(false) }} 
                            className="w-full bg-white rounded-xl border border-[#ececed] flex items-center justify-between p-5 hover:bg-slate-50 transition-colors shadow-sm cursor-pointer"
                          >
                            <div className="text-[16px] font-medium text-black uppercase text-left">{g.name}</div>
                            <div className="w-[28px] h-[28px] rounded-full border border-[#cecfd2] flex items-center justify-center relative shrink-0">
                              {g.id === gym.id && <div className="w-3.5 h-3.5 rounded-full bg-[#00B4CC]" />}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {!isGymAdmin && (
            <button type="button" onClick={() => setDeleteOpen(true)} className="fn-control is-danger">
              <Trash2 size={15} />
              <span>{t.common.delete}</span>
            </button>
          )}

          {!isGymAdmin && (gymStatus === 'ACTIVE' || gymStatus === 'INACTIVE') ? (
            <StatusSwitch
              checked={gymStatus === 'ACTIVE'}
              onToggle={handleToggleStatus}
              busy={toggleStatus.isPending}
              label={gymStatus === 'ACTIVE' ? t.gyms.active : t.gyms.inactive}
              ariaLabel={`${t.gyms.status}: ${gym.name}`}
              showLabel
            />
          ) : (
            <StatusBadge tone={GYM_STATUS_TONE[gymStatus ?? 'ACTIVE'] ?? 'success'}>
              {gymStatus === 'INACTIVE' ? t.gyms.inactive : gymStatus === 'DRAFT' ? t.gyms.draft : t.gyms.active}
            </StatusBadge>
          )}
        </div>
      </header>

      {deleteOpen && (
        <ConfirmDeleteModal name={gym.name} onConfirm={handleDelete} onCancel={() => setDeleteOpen(false)} isLoading={isDeleting} />
      )}

      {/* Sections: share the row width, scroll when they no longer fit; the open one kept in view */}
      {(!isGymAdmin || isYogaOrPilates) && (
        <div className="w-full border-b border-[#e6ebf0]">
          <nav ref={tabNavRef} className="relative -mb-px flex w-full overflow-x-auto no-scrollbar" aria-label="Zal bölmələri">
            {visibleTabs.map((tab) => {
              const isActive = activeTab === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  ref={isActive ? activeTabRef : undefined}
                  onClick={() => setActiveTab(tab.key)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex-1 shrink-0 cursor-pointer whitespace-nowrap rounded-t-md px-3 pb-3 pt-1.5 text-center text-[13.5px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#00b4cc]/40',
                    isActive ? 'text-[#14234b]' : 'text-[#476c8c] hover:bg-[#011729]/[0.03] hover:text-[#14234b]',
                  )}
                >
                  {getTabLabel(tab.key)}
                </button>
              )
            })}
            {indicator ? (
              <span
                aria-hidden
                className={cn('pointer-events-none absolute bottom-0 left-0 h-0.5 rounded-full bg-[#00b4cc]', indicator.animate && 'transition-[transform,width] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none')}
                style={{ width: indicator.width, transform: `translateX(${indicator.left}px)` }}
              />
            ) : null}
          </nav>
        </div>
      )}

      <div className="w-full min-h-[500px]">{renderTab()}</div>

      {isQrModalOpen && <GymQrModal gymId={gym.id} gymName={gym.name} onClose={closeQr} />}
    </div>
  )
}