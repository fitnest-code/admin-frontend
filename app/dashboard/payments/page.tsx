import { Suspense } from 'react'
import { AdminLayout } from '@/components/layout/admin-layout'
import { PaymentsPage } from '@/components/dashboard/lists/payments-page'

export default function Page() {
  return (
    <AdminLayout>
      <Suspense>
        <PaymentsPage />
      </Suspense>
    </AdminLayout>
  )
}
