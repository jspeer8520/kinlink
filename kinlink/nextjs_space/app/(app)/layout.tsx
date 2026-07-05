import { redirect } from 'next/navigation'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { AppNav } from '@/components/app/app-nav'
import { AssistantProvider } from '@/components/assistant/assistant-context'
import { AssistantFab } from '@/components/assistant/assistant-fab'

export const dynamic = 'force-dynamic'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) redirect('/login')
  return (
    <AssistantProvider>
      <div className="min-h-screen bg-background">
        <AppNav userName={session.user.name ?? session.user.email ?? 'You'} />
        <main className="mx-auto max-w-[1200px] px-4 pb-24 pt-4 md:pb-10">{children}</main>
        <AssistantFab />
      </div>
    </AssistantProvider>
  )
}
