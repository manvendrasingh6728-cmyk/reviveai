import { prisma } from '../lib/prisma';
import { anthropic } from '../lib/anthropic';
import { getMailer } from '../lib/google';

interface Turn {
  role: 'caller' | 'receptionist';
  text: string;
  timestamp: Date;
}

interface ReceptionistAction {
  message: string;
  action: 'continue' | 'book_appointment' | 'take_message' | 'end_call';
  data?: Record<string, any>;
}

// In-memory conversation store keyed by Twilio CallSid
const conversations = new Map<string, { businessId: string; turns: Turn[] }>();

export function initConversation(callSid: string, businessId: string): void {
  conversations.set(callSid, { businessId, turns: [] });
}

export function addTurn(callSid: string, role: 'caller' | 'receptionist', text: string): void {
  const conv = conversations.get(callSid);
  if (conv) conv.turns.push({ role, text, timestamp: new Date() });
}

async function buildSystemPrompt(businessId: string): Promise<string> {
  const [business, settings] = await Promise.all([
    prisma.business.findUnique({
      where: { id: businessId },
      select: { name: true, phone: true, website: true, bookingLink: true },
    }),
    prisma.receptionistSettings.findUnique({ where: { businessId } }),
  ]);

  if (!business) throw new Error('Business not found');

  let faqsText = '';
  if (settings?.faqs) {
    try {
      const faqs = JSON.parse(settings.faqs) as Array<{ q: string; a: string }>;
      faqsText = faqs.map((f) => `Q: ${f.q}\nA: ${f.a}`).join('\n\n');
    } catch { /* ignore malformed JSON */ }
  }

  return `You are an AI phone receptionist for ${business.name}. Answer all calls professionally and warmly.

BUSINESS DETAILS:
- Name: ${business.name}
- Phone: ${business.phone ?? 'N/A'}
- Website: ${business.website ?? 'N/A'}
- Booking link: ${business.bookingLink ?? 'N/A'}
${settings?.businessHours ? `- Business hours: ${settings.businessHours}` : ''}

${faqsText ? `FREQUENTLY ASKED QUESTIONS:\n${faqsText}` : ''}

YOUR JOB:
1. Greet callers warmly and answer questions about the business
2. Help book appointments — collect caller's name, preferred date/time, and service needed
3. Take messages for the owner when you can't help
4. Keep every response SHORT (1-2 sentences max) — this is a live phone call
5. If caller wants to be transferred or is angry, use action "end_call" and say you'll have someone call them back shortly

CRITICAL: Respond ONLY with a single valid JSON object — no text before or after:
{
  "message": "Exactly what you will say to the caller",
  "action": "continue" | "book_appointment" | "take_message" | "end_call",
  "data": {}
}

For book_appointment data include: { "callerName": "", "service": "", "preferredTime": "", "callerPhone": "" }
For take_message data include: { "callerName": "", "message": "", "callerPhone": "" }`;
}

export async function processCallerSpeech(
  callSid: string,
  speechResult: string,
  callerPhone: string
): Promise<ReceptionistAction> {
  const conv = conversations.get(callSid);
  if (!conv) return { message: "Thank you for calling. Please hold while I connect you.", action: 'continue' };

  addTurn(callSid, 'caller', speechResult);

  const systemPrompt = await buildSystemPrompt(conv.businessId);

  // Build message history for Claude
  const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [];
  for (const turn of conv.turns) {
    messages.push({
      role: turn.role === 'caller' ? 'user' : 'assistant',
      content: turn.role === 'caller' ? turn.text : JSON.stringify({ message: turn.text, action: 'continue', data: {} }),
    });
  }

  try {
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 300,
      system: systemPrompt,
      messages,
    });

    const raw = response.content[0].type === 'text' ? response.content[0].text.trim() : '';
    let parsed: ReceptionistAction;

    try {
      parsed = JSON.parse(raw);
    } catch {
      // Fallback if Claude doesn't return valid JSON
      parsed = { message: raw.slice(0, 200), action: 'continue' };
    }

    addTurn(callSid, 'receptionist', parsed.message);

    // Handle special actions
    if (parsed.action === 'book_appointment' && parsed.data) {
      await saveAppointmentRequest(conv.businessId, callerPhone, parsed.data);
    }
    if (parsed.action === 'take_message' && parsed.data) {
      await saveMessage(conv.businessId, callerPhone, parsed.data);
    }

    return parsed;
  } catch {
    return {
      message: "I'm sorry, I'm having a little trouble. Please hold and someone will be right with you.",
      action: 'continue',
    };
  }
}

async function saveAppointmentRequest(
  businessId: string,
  callerPhone: string,
  data: Record<string, any>
): Promise<void> {
  await prisma.agentLog.create({
    data: {
      businessId,
      agentType: 'receptionist',
      action: `Appointment request: ${data.callerName ?? 'Unknown'} — ${data.service ?? 'Service not specified'} — ${data.preferredTime ?? 'Time not specified'}`,
      status: 'success',
      metadata: JSON.stringify({ ...data, callerPhone }),
    },
  });
}

async function saveMessage(
  businessId: string,
  callerPhone: string,
  data: Record<string, any>
): Promise<void> {
  await prisma.agentLog.create({
    data: {
      businessId,
      agentType: 'receptionist',
      action: `Message from ${data.callerName ?? callerPhone}: "${data.message ?? ''}"`,
      status: 'success',
      metadata: JSON.stringify({ ...data, callerPhone }),
    },
  });
}

export async function finalizeCall(
  callSid: string,
  callerPhone: string,
  callDuration: number
): Promise<void> {
  const conv = conversations.get(callSid);
  if (!conv || conv.turns.length === 0) {
    conversations.delete(callSid);
    return;
  }

  const { businessId, turns } = conv;
  const transcriptJson = JSON.stringify(turns, null, 2);

  // Generate AI summary
  let summary = '';
  try {
    const summaryRes = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 200,
      messages: [
        {
          role: 'user',
          content: `Summarize this phone call transcript in 2-3 sentences. Focus on what the caller needed and what was resolved:\n\n${turns.map((t) => `${t.role.toUpperCase()}: ${t.text}`).join('\n')}`,
        },
      ],
    });
    const block = summaryRes.content[0];
    summary = block.type === 'text' ? block.text.trim() : '';
  } catch { /* non-fatal */ }

  const appointmentBooked = turns.some((t) => t.role === 'receptionist' && t.text.toLowerCase().includes('book'));

  const callLog = await prisma.callLog.create({
    data: {
      businessId,
      callerPhone,
      callSid,
      duration: callDuration,
      status: turns.length > 1 ? 'answered' : 'missed',
      transcript: transcriptJson,
      summary,
      appointmentBooked,
    },
  });

  conversations.delete(callSid);

  // Send transcript email to owner
  await sendTranscriptEmail(businessId, callerPhone, callLog.id, turns, summary, callDuration);
}

async function sendTranscriptEmail(
  businessId: string,
  callerPhone: string,
  callLogId: string,
  turns: Turn[],
  summary: string,
  duration: number
): Promise<void> {
  try {
    const business = await prisma.business.findUnique({
      where: { id: businessId },
      select: { email: true, name: true },
    });
    if (!business) return;

    const mailer = getMailer();
    const transcriptHtml = turns
      .map(
        (t) =>
          `<tr><td style="padding:6px 12px;color:${t.role === 'caller' ? '#1e40af' : '#166534'};font-weight:600;white-space:nowrap;vertical-align:top">${t.role === 'caller' ? '📞 Caller' : '🤖 AI'}</td><td style="padding:6px 12px;color:#374151">${t.text}</td></tr>`
      )
      .join('');

    const mins = Math.floor(duration / 60);
    const secs = duration % 60;
    const durationStr = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;

    await mailer.sendMail({
      from: process.env.SMTP_USER,
      to: business.email,
      subject: `📋 Call transcript — ${callerPhone} — ${new Date().toLocaleString()}`,
      html: `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
          <h2 style="color:#0ea5e9">Call Transcript — ${business.name}</h2>
          <table style="border-collapse:collapse;margin-bottom:16px">
            <tr><td style="color:#6b7280;padding:4px 12px 4px 0">Caller</td><td style="font-weight:600">${callerPhone}</td></tr>
            <tr><td style="color:#6b7280;padding:4px 12px 4px 0">Duration</td><td>${durationStr}</td></tr>
            <tr><td style="color:#6b7280;padding:4px 12px 4px 0">Time</td><td>${new Date().toLocaleString()}</td></tr>
          </table>
          ${summary ? `<div style="background:#f0f9ff;border-left:4px solid #0ea5e9;padding:12px 16px;border-radius:4px;margin-bottom:20px"><strong>Summary:</strong> ${summary}</div>` : ''}
          <h3 style="color:#374151">Full transcript</h3>
          <table style="width:100%;border-collapse:collapse;background:#f9fafb;border-radius:8px;overflow:hidden">
            ${transcriptHtml}
          </table>
          <p style="color:#9ca3af;font-size:12px;margin-top:20px">Managed by ReviveAI AI Receptionist</p>
        </div>
      `,
    });
  } catch { /* non-fatal — transcript is saved in DB */ }
}
