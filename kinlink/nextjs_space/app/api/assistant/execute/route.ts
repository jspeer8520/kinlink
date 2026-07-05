import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { executeAction, type ProposedAction, type AssistantActionType } from '@/lib/assistant/actions'

export const dynamic = 'force-dynamic'

const KNOWN: AssistantActionType[] = ['create_safe_zone', 'set_sharing', 'set_respect_mode', 'send_checkin', 'mark_all_read']

// Executes an assistant-proposed action AFTER the user has confirmed it in the
// UI. Re-validates the session and (inside the executors) circle membership.
export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const type = body?.type
  if (!type || !KNOWN.includes(type)) {
    return NextResponse.json({ ok: false, message: 'Unknown or missing action.' }, { status: 400 })
  }

  const action: ProposedAction = {
    type,
    label: typeof body?.label === 'string' ? body.label : '',
    requiresConfirmation: true,
    circleId: typeof body?.circleId === 'string' ? body.circleId : null,
    args: body?.args && typeof body.args === 'object' ? body.args : {},
  }

  try {
    const result = await executeAction(session.user.id, action)
    return NextResponse.json(result, { status: result.ok ? 200 : 400 })
  } catch (e) {
    console.error('assistant execute failed', e)
    return NextResponse.json({ ok: false, message: 'Something went wrong running that action.' }, { status: 500 })
  }
}
