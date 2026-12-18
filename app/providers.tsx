'use client'

import { useState, useEffect } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { createQueryClient } from '@/lib/query/query-client'
import { Toaster, toast } from 'sonner'
import { showToast } from '@/components/ui/app-toast'
import { useI18nStore } from '@/lib/i18n'

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => createQueryClient())

  useEffect(() => {
    // Initialize language store on client mount
    const stored = localStorage.getItem("fitnest-language");
    if (stored === "AZ" || stored === "EN" || stored === "RU") {
      useI18nStore.getState().setLocale(stored);
    }

    // Every page calls sonner's toast.success / toast.error directly; route them all to the one admin toast.
    const original = { success: toast.success, error: toast.error }
    toast.success = (message) => showToast('success', message)
    toast.error = (message) => showToast('error', message)
    return () => {
      toast.success = original.success
      toast.error = original.error
    }
  }, [])

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster position="top-right" expand offset={20} gap={12} visibleToasts={4} />
    </QueryClientProvider>
  )
}
