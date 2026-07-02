import { auth } from '@/auth'
import PickClient from './PickClient'

export const dynamic = 'force-dynamic'

export default async function PickPage() {
  const session = await auth()
  const userId = session?.userId ?? null
  
  return <PickClient mode={userId ? 'signed-in' : 'guest'} />
}
