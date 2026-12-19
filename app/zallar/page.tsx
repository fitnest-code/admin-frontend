import { redirect } from 'next/navigation'

// Old mock gym pages; the real ones (database, server paging/search) live under /gyms.
export default function ZallarPage() {
  redirect('/gyms')
}
