import { AdminLayout } from '@/components/layout/admin-layout'
import { AbbBnplDetailPage } from '@/components/abb-bnpl/abb-bnpl-detail'

interface Props {
  params: Promise<{ reference: string }>
}

export default async function AbbBolOdeDetailRoute({ params }: Props) {
  const { reference } = await params

  return (
    <AdminLayout>
      <AbbBnplDetailPage reference={reference} />
    </AdminLayout>
  )
}
