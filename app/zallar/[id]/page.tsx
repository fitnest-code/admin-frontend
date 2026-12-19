import { redirect } from 'next/navigation'

export default async function ZalPage({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/gyms/${encodeURIComponent((await params).id)}`)
}
