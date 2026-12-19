import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { CategoryDetailV3, GymCreateStep6SubscriptionRequestV3 } from '@/lib/types/gym'

export interface LocalTrainer {
  name: string;
  surname: string;
  professionId: string;
  professionName?: string;
  phone: string;
  email: string;
  photo?: File;
  preview: string;
  lessonTypeIds?: number[];
}

export interface LocalAdmin {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  password: string;
  role?: string;
}

export interface Step1Data {
  mainCategoryDetails: CategoryDetailV3[];
  subCategoryDetails: CategoryDetailV3[];
  hasSubcategories: boolean;
  name: string;
  description: string;
  descriptionEn?: string;
  descriptionRu?: string;
  phone: string;
  email: string | null;
  lessonTypeIds: number[];
}

export interface Step3Data {
  generalWorkHours: any[];
  workHoursWoman: any[];
  workHoursMan: any[];
  restDays: any[];
}

export interface Step4Data {
  cityId: number | null;
  city?: string;
  rayon?: string;
  address: string;
  lat: number | null;
  lng: number | null;
}

export interface Step6Data {
  subscriptions: GymCreateStep6SubscriptionRequestV3[];
  serviceIcons?: File[];
}

interface GymState {
  gymId: number | null;
  currentTab: string | null;
  completedSteps: string[];
  step1Data: Step1Data | null;
  step2Trainers: LocalTrainer[];
  step3Data: Step3Data | null;
  step4Data: Step4Data | null;
  step5Photos: { cover: File | null; categoryCovers: { file: File; categoryId: number }[]; rooms: { name: string; file: File; categoryId: number | null }[] } | null;
  step6Data: Step6Data | null;
  step7Admins: LocalAdmin[];

  setGymId: (id: number) => void;
  setCurrentTab: (tab: string) => void;
  markStepCompleted: (stepKey: string) => void;
  isStepAccessible: (stepKey: string, allStepKeys: string[]) => boolean;
  setStep1Data: (data: Step1Data) => void;
  setStep2Trainers: (trainers: LocalTrainer[]) => void;
  addStep2Trainer: (trainer: LocalTrainer) => void;
  removeStep2Trainer: (index: number) => void;
  updateStep2Trainer: (index: number, trainer: LocalTrainer) => void;
  setStep3Data: (data: Step3Data) => void;
  setStep4Data: (data: Step4Data) => void;
  setStep5Photos: (photos: { cover: File | null; categoryCovers: { file: File; categoryId: number }[]; rooms: { name: string; file: File; categoryId: number | null }[] }) => void;
  setStep6Data: (data: Step6Data) => void;
  setStep7Admins: (admins: LocalAdmin[]) => void;
  addStep7Admin: (admin: LocalAdmin) => void;
  updateStep7Admin: (index: number, admin: LocalAdmin) => void;
  removeStep7Admin: (index: number) => void;
  resetGym: () => void;
  resetStep1Data: () => void;
  resetStep2Trainers: () => void;
  resetStep3Data: () => void;
  resetStep4Data: () => void;
  resetStep5Photos: () => void;
  resetStep6Data: () => void;
  resetStep7Admins: () => void;
}

/** True once the "Yeni zal" wizard holds anything worth continuing. */
export const hasGymDraft = (s: Pick<GymState, 'step1Data' | 'completedSteps' | 'step2Trainers'>) =>
  Boolean(s.step1Data) || s.completedSteps.length > 0 || s.step2Trainers.length > 0

export const useGymStore = create<GymState>()(
  persist(
    (set, get) => ({
      gymId: null, 
      currentTab: null,
      completedSteps: [],
      step1Data: null,
      step2Trainers: [],
      step3Data: null,
      step4Data: null,
      step5Photos: null,
      step6Data: null,
      step7Admins: [],

      setGymId: (id) => set({ gymId: id }),
      setCurrentTab: (tab) => set({ currentTab: tab }),
      markStepCompleted: (stepKey) => set((state) => ({
        completedSteps: state.completedSteps.includes(stepKey)
          ? state.completedSteps
          : [...state.completedSteps, stepKey]
      })),
      isStepAccessible: (stepKey, allStepKeys) => {
        const state = get();
        const stepIndex = allStepKeys.indexOf(stepKey);
        if (stepIndex === 0) return true; // First step is always accessible
        // A step is accessible if the previous step has been completed
        const prevStep = allStepKeys[stepIndex - 1];
        return state.completedSteps.includes(prevStep);
      },
      setStep1Data: (data) => set({ step1Data: data }),
      setStep2Trainers: (trainers) => set({ step2Trainers: trainers }),
      addStep2Trainer: (trainer) => set((state) => ({ 
        step2Trainers: [...state.step2Trainers, trainer] 
      })),
      removeStep2Trainer: (index) => set((state) => ({
        step2Trainers: state.step2Trainers.filter((_, i) => i !== index)
      })),
      updateStep2Trainer: (index, trainer) => set((state) => ({
        step2Trainers: state.step2Trainers.map((t, i) => i === index ? trainer : t)
      })),
      setStep3Data: (data) => set({ step3Data: data }),
      setStep4Data: (data) => set({ step4Data: data }),
      setStep5Photos: (photos) => set({ step5Photos: photos }),
      setStep6Data: (data) => set({ step6Data: data }),
      setStep7Admins: (admins) => set({ step7Admins: admins }),
      addStep7Admin: (admin) => set((state) => ({ 
        step7Admins: [...state.step7Admins, admin] 
      })),
      updateStep7Admin: (index, admin) => set((state) => ({
        step7Admins: state.step7Admins.map((a, i) => i === index ? admin : a)
      })),
      removeStep7Admin: (index) => set((state) => ({
        step7Admins: state.step7Admins.filter((_, i) => i !== index)
      })),
      resetGym: () => {
        set({ 
          gymId: null, 
          currentTab: null,
          completedSteps: [],
          step1Data: null,
          step2Trainers: [], 
          step3Data: null,
          step4Data: null,
          step5Photos: null,
          step6Data: null,
          step7Admins: [] 
        });
        localStorage.removeItem('gym-storage');
      },
      resetStep1Data: () => set({ step1Data: null }),
      resetStep2Trainers: () => set({ step2Trainers: [] }),
      resetStep3Data: () => set({ step3Data: null }),
      resetStep4Data: () => set({ step4Data: null }),
      resetStep5Photos: () => set({ step5Photos: null }),
      resetStep6Data: () => set({ step6Data: null }),
      resetStep7Admins: () => set({ step7Admins: [] }),
    }),
    {
      name: 'gym-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ 
        gymId: state.gymId,
        currentTab: state.currentTab,
        completedSteps: state.completedSteps,
        step1Data: state.step1Data,
        step2Trainers: state.step2Trainers.map(t => ({ ...t, photo: undefined })), // Don't persist File
        step3Data: state.step3Data,
        step4Data: state.step4Data,
        // step5Photos intentionally omitted — File blobs can't survive localStorage
        step6Data: state.step6Data ? { ...state.step6Data, serviceIcons: undefined } : null,
        // step7Admins intentionally omitted: they include passwords, which must not sit in localStorage
      }),
      // After a reload, photos (File objects) are gone: send the wizard back to the first step that needs one re-picked.
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const ORDER = ["info", "trainers", "workingHours", "address", "images", "plans", "admins"];
        const firstMissing = state.step2Trainers.some((t) => !t.photo) ? "trainers" : state.step5Photos ? null : "images";
        if (!firstMissing) return;
        const cut = ORDER.indexOf(firstMissing);
        state.completedSteps = state.completedSteps.filter((k) => ORDER.indexOf(k) < cut);
        if (state.currentTab && ORDER.indexOf(state.currentTab) > cut) state.currentTab = firstMissing;
        state.step5Photos = null;
      },
    }
  )
)