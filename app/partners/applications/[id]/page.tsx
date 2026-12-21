import { AdminLayout } from '@/components/layout/admin-layout'
import { PartnerApplicationDetail } from '@/components/partners/partner-application-detail'

interface Props {
  params: Promise<{ id: string }>
}

export default async function PartnerApplicationRoute({ params }: Props) {
  const { id } = await params
  return (
    <AdminLayout>
      <PartnerApplicationDetail id={Number(id)} />
    </AdminLayout>
  )
}
