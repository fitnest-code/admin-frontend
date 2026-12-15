import { Suspense } from 'react'
import { AdminLayout }    from '@/components/layout/admin-layout'
import { CustomersList } from '@/components/customers/customers-list'

export default function CustomersPage() {
  return (
    <AdminLayout>
      <Suspense>
        <CustomersList />
      </Suspense>
    </AdminLayout>
  )
}
