import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { buildAssistantContext } from '@/lib/assistant/context'
import { actionRequiresConfirmation, type AssistantActionType } from '@/lib/assistant/actions'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const MODEL = 'gpt-5.4-mini'
const API_URL = 'https://apps.abacus.ai/v1/chat/completions'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

function systemPrompt(contextJson: string): string {
  return `You are Halo, the built-in AI copilot for SafeCircle — a privacy-first family-safety app where families share live location within trusted "circles", set up "safe zones" (geofenced places), check in, and trigger SOS alerts.

Your job:
1. Answer natural-language questions about the app and the family's live status using ONLY the CONTEXT below. Never invent members, locations, or events. If the context lacks the answer, say so plainly.
2. Help users understand and troubleshoot features (geofences/safe zones, sharing, Respect Mode, notifications, privacy, SOS).
3. When the user asks you to DO something, PROPOSE an action (see ACTIONS) — do not claim it is done. The app will run it only after the user taps Confirm.

How to reason about common questions:
- "Is everyone home?": check each member's "whereabouts". "At <place>" where the place is a home-type place = home. Report who is home vs away, and note anyone whose sharing is paused or in Respect Mode (their location is unknown by design).
- "Why didn't my geofence/safe-zone alert fire?": geofence events only fire when (a) the member is sharing live location (not paused, not Respect Mode), (b) their device has sent a recent location fix (check lastSeen — a stale/old fix means no crossing was detected), and (c) a matching safe zone exists with a radius that the member actually crossed. Diagnose using the member's sharing state, lastSeen, and the circle's places. Be specific about the likely cause.
- Privacy questions: reassure accurately — paused members and Respect Mode members do not expose live location; this is intentional, not a bug.

ACTIONS you may propose (set "action" in your JSON, else null). Always requiresConfirmation=true:
- create_safe_zone: create a geofenced safe zone centered on the user's current location. args: { name: string, radius?: number(meters, 50-2000, default 150), type?: "home"|"school"|"work"|"custom" }. Requires circleId.
- set_sharing: pause or resume the user's own live location sharing. args: { paused: boolean }. Requires circleId.
- set_respect_mode: turn Respect Mode on/off for the user (status-only sharing). args: { enabled: boolean }. Requires circleId.
- send_checkin: post a check-in to the circle. args: { status: "safe"|"on_my_way"|"arrived", message?: string }. Requires circleId.
- mark_all_read: mark all the user's notifications as read. No args.
To invite someone, you do NOT need an action — just share the circle's inviteCode from context and tell them the other person enters it on the Circles page.
Only propose an action the user actually asked for. Pick the circleId from context (if multiple circles, choose by name the user mentioned, else the first). Never propose creating a safe zone if you have no location for the user — instead explain they can drop it on the Places map.

OUTPUT: Respond with raw JSON only (no markdown, no code fences) matching exactly:
{
  "reply": "warm, concise, plain-language answer (2-5 sentences max)",
  "action": null,
  "suggestions": ["short follow-up chip", "another"]
}
When proposing an action, "action" is an object:
{ "type": "create_safe_zone", "label": "Create safe zone \"Home\" (150 m) at your current location in Rivera Family?", "requiresConfirmation": true, "circleId": "<id>", "args": { "name": "Home", "radius": 150, "type": "home" } }
"suggestions" is 0-3 short strings the user might tap next. Keep them relevant.

CONTEXT (live, authoritative):
${contextJson}`
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })

  const apiKey = process.env.ABACUSAI_API_KEY
  if (!apiKey) {
    return NextResponse.json({ message: 'Assistant is not configured (missing API key).' }, { status: 500 })
  }

  const body = await request.json().catch(() => ({}))
  const history: ChatMessage[] = Array.isArray(body?.messages) ? body.messages : []
  const trimmed = history
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-12)
  if (trimmed.length === 0) {
    return NextResponse.json({ message: 'No message provided.' }, { status: 400 })
  }

  let contextJson: string
  try {
    const ctx = await buildAssistantContext(session.user.id)
    contextJson = JSON.stringify(ctx)
  } catch (e) {
    console.error('assistant context build failed', e)
    return NextResponse.json({ message: 'Could not load your family status right now.' }, { status: 500 })
  }

  const messages = [
    { role: 'system' as const, content: systemPrompt(contextJson) },
    ...trimmed.map((m) => ({ role: m.role, content: m.content })),
  ]

  let llmRes: Response
  try {
    llmRes = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: MODEL,
        messages,
        temperature: 0.3,
        max_tokens: 900,
        response_format: { type: 'json_object' },
      }),
    })
  } catch (e) {
    console.error('assistant LLM fetch failed', e)
    return NextResponse.json({ message: 'The assistant could not be reached. Please try again.' }, { status: 502 })
  }

  if (!llmRes.ok) {
    const txt = await llmRes.text().catch(() => '')
    console.error('assistant LLM error', llmRes.status, txt)
    // Surface known, actionable conditions with a clear message.
    const lower = txt.toLowerCase()
    if (lower.includes('no remaining credits') || lower.includes('credits')) {
      return NextResponse.json(
        { message: 'Halo is temporarily unavailable — the workspace has run out of AI usage credits. Add credits to your Abacus.AI account to re-enable the assistant.' },
        { status: 503 }
      )
    }
    if (llmRes.status === 401 || llmRes.status === 403) {
      return NextResponse.json({ message: 'Halo is not authorized right now. Please check the assistant configuration.' }, { status: 502 })
    }
    return NextResponse.json({ message: 'The assistant hit an error. Please try again in a moment.' }, { status: 502 })
  }

  const data = await llmRes.json().catch(() => null)
  const raw = data?.choices?.[0]?.message?.content
  if (!raw || typeof raw !== 'string') {
    return NextResponse.json({ message: 'The assistant returned an empty response.' }, { status: 502 })
  }

  let parsed: any
  try {
    parsed = JSON.parse(raw)
  } catch {
    // Fallback: treat the raw text as a plain reply.
    parsed = { reply: raw, action: null, suggestions: [] }
  }

  const reply = typeof parsed?.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : "I'm not sure how to help with that yet."
  const suggestions: string[] = Array.isArray(parsed?.suggestions)
    ? parsed.suggestions.filter((s: any) => typeof s === 'string').slice(0, 3)
    : []

  // Sanitize any proposed action: enforce confirmation + known types server-side.
  let action = null
  const a = parsed?.action
  const KNOWN: AssistantActionType[] = ['create_safe_zone', 'set_sharing', 'set_respect_mode', 'send_checkin', 'mark_all_read']
  if (a && typeof a === 'object' && KNOWN.includes(a.type)) {
    action = {
      type: a.type as AssistantActionType,
      label: typeof a.label === 'string' && a.label.trim() ? a.label.trim() : 'Confirm this action?',
      requiresConfirmation: actionRequiresConfirmation(a.type),
      circleId: typeof a.circleId === 'string' ? a.circleId : null,
      args: a.args && typeof a.args === 'object' ? a.args : {},
    }
  }

  return NextResponse.json({ reply, action, suggestions })
}
