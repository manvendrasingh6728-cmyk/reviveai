import { prisma } from '../lib/prisma';
import { sendSMS, formatPhone } from '../lib/twilio';
import { personalizeMessage } from '../lib/anthropic';

function buildMessage(template: string, name: string, business: string, link: string): string {
  return template
    .replace(/{name}/g, name)
    .replace(/{business}/g, business)
    .replace(/{link}/g, link);
}

export async function sendReviewRequest(businessId: string, customerId: string): Promise<void> {
  const [business, customer, settings] = await Promise.all([
    prisma.business.findUnique({ where: { id: businessId } }),
    prisma.customer.findUnique({ where: { id: customerId } }),
    prisma.agentSettings.findUnique({ where: { businessId } }),
  ]);

  if (!business || !customer || !settings?.reviewAgentEnabled) return;
  if (!settings.reviewGoogleLink) return;

  const alreadySent = await prisma.sMSLog.findFirst({
    where: {
      businessId,
      customerId,
      messageType: { in: ['review_request', 'review_followup'] },
      sentAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
    },
  });
  if (alreadySent) return;

  const raw = buildMessage(settings.reviewMessage, customer.name, business.name, settings.reviewGoogleLink);
  const message = await personalizeMessage(raw, customer.name, business.name);

  try {
    const sid = await sendSMS(formatPhone(customer.phone), message);
    await prisma.sMSLog.create({
      data: { businessId, customerId, messageType: 'review_request', message, twilioSid: sid },
    });
    await prisma.agentLog.create({
      data: {
        businessId,
        agentType: 'review',
        customerId,
        action: `Review request SMS sent to ${customer.name}`,
        status: 'success',
      },
    });

    // Schedule follow-up after 24 hours
    setTimeout(() => sendReviewFollowUp(businessId, customerId), 24 * 60 * 60 * 1000);
  } catch (err: any) {
    await prisma.agentLog.create({
      data: {
        businessId,
        agentType: 'review',
        customerId,
        action: `Review request SMS failed`,
        status: 'failed',
        metadata: err.message,
      },
    });
  }
}

export async function sendReviewFollowUp(businessId: string, customerId: string): Promise<void> {
  const [business, customer, settings] = await Promise.all([
    prisma.business.findUnique({ where: { id: businessId } }),
    prisma.customer.findUnique({ where: { id: customerId } }),
    prisma.agentSettings.findUnique({ where: { businessId } }),
  ]);

  if (!business || !customer || !settings?.reviewAgentEnabled) return;
  if (!settings.reviewGoogleLink) return;

  // Don't send follow-up if already sent one
  const followUpSent = await prisma.sMSLog.findFirst({
    where: { businessId, customerId, messageType: 'review_followup' },
  });
  if (followUpSent) return;

  const raw = buildMessage(settings.reviewFollowUpMsg, customer.name, business.name, settings.reviewGoogleLink);
  const message = await personalizeMessage(raw, customer.name, business.name, 'This is a follow-up reminder, keep it brief');

  try {
    const sid = await sendSMS(formatPhone(customer.phone), message);
    await prisma.sMSLog.create({
      data: { businessId, customerId, messageType: 'review_followup', message, twilioSid: sid },
    });
    await prisma.agentLog.create({
      data: {
        businessId,
        agentType: 'review',
        customerId,
        action: `Review follow-up SMS sent to ${customer.name}`,
        status: 'success',
      },
    });
  } catch (err: any) {
    await prisma.agentLog.create({
      data: {
        businessId,
        agentType: 'review',
        customerId,
        action: 'Review follow-up SMS failed',
        status: 'failed',
        metadata: err.message,
      },
    });
  }
}

// Called 2 hours after a visit is logged
export function scheduleReviewRequest(businessId: string, customerId: string): void {
  setTimeout(() => sendReviewRequest(businessId, customerId), 2 * 60 * 60 * 1000);
}
