import { Suspense } from 'react'
import { AdminLayout } from '@/components/layout/admin-layout'
import { SubscriptionsPage } from '@/components/dashboard/lists/subscriptions-page'

export default function Page() {
  return (
    <AdminLayout>
      <Suspense>
        <SubscriptionsPage />
      </Suspense>
    </AdminLayout>
  )
}
