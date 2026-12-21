import { AdminLayout } from '@/components/layout/admin-layout'
import { ReviewsTab } from '@/components/gyms/dashboard/reviews-tab'

/** Every gym's reviews, under Tərəfdaşlar. */
export default function ReviewsPage() {
  return (
    <AdminLayout>
      <div className="flex flex-col gap-5">
        <h1 className="text-xl font-bold text-foreground">Rəylər</h1>
        <ReviewsTab allGyms />
      </div>
    </AdminLayout>
  )
}
