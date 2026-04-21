import { prisma } from '../lib/prisma';
import { sendSMS } from '../lib/twilio';
import { personalizeMessage } from '../lib/anthropic';

/**
 * Called when Twilio reports a missed call (no-answer / busy / failed).
 * Finds the business by the Twilio number that received the call,
 * sends an auto-text to the caller, and stores it in the inbox.
 */
export async function handleMissedCall(
  twilioNumber: string,
  callerPhone: string,
  callerName?: string
): Promise<void> {
  const settings = await prisma.receptionistSettings.findFirst({
    where: { twilioNumber },
    include: { business: { select: { id: true, name: true } } },
  });

  if (!settings || !settings.missedCallEnabled) return;

  const business = settings.business;
  const template = settings.missedCallMessage;
  const message = template
    .replace(/{business}/g, business.name)
    .replace(/{name}/g, callerName || 'there');

  try {
    const sid = await sendSMS(callerPhone, message);

    await prisma.inboxMessage.create({
      data: {
        businessId: business.id,
        fromPhone: twilioNumber,
        toPhone: callerPhone,
        body: message,
        direction: 'outbound',
        type: 'missed_call_reply',
        twilioSid: sid,
      },
    });

    await prisma.agentLog.create({
      data: {
        businessId: business.id,
        agentType: 'missed_call',
        action: `Missed call auto-text sent to ${callerPhone}`,
        status: 'success',
        metadata: JSON.stringify({ callerPhone, twilioNumber }),
      },
    });
  } catch (err: any) {
    await prisma.agentLog.create({
      data: {
        businessId: business.id,
        agentType: 'missed_call',
        action: `Missed call auto-text failed for ${callerPhone}`,
        status: 'failed',
        metadata: err.message,
      },
    });
  }
}

/**
 * Called when an inbound SMS arrives on a business's Twilio number.
 * Stores the message in the inbox so the owner can see it in the dashboard.
 */
export async function handleInboundSMS(
  twilioNumber: string,
  fromPhone: string,
  body: string,
  twilioSid: string
): Promise<void> {
  const settings = await prisma.receptionistSettings.findFirst({
    where: { twilioNumber },
    include: { business: { select: { id: true } } },
  });
  if (!settings) return;

  await prisma.inboxMessage.create({
    data: {
      businessId: settings.business.id,
      fromPhone,
      toPhone: twilioNumber,
      body,
      direction: 'inbound',
      type: 'inbound_sms',
      read: false,
      twilioSid,
    },
  });
}
