import { Suspense } from 'react'
import { AdminLayout } from '@/components/layout/admin-layout'
import { RefundsPage } from '@/components/dashboard/lists/refunds-page'

export default function Page() {
  return (
    <AdminLayout>
      <Suspense>
        <RefundsPage />
      </Suspense>
    </AdminLayout>
  )
}
