import { auth } from '@/auth'
import NetflixImportForm from './NetflixImportForm'

export default async function NetflixImportPage() {
  const session = await auth()
  return <NetflixImportForm mode={session?.userId ? 'signed-in' : 'guest'} />
}
