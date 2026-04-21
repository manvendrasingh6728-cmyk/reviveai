import { prisma } from '../lib/prisma';
import { sendSMS, formatPhone } from '../lib/twilio';
import { personalizeMessage } from '../lib/anthropic';

function buildMessage(template: string, name: string, business: string, link: string): string {
  return template
    .replace(/{name}/g, name)
    .replace(/{business}/g, business)
    .replace(/{link}/g, link || 'us');
}

export async function sendRebookMessage(businessId: string, customerId: string): Promise<void> {
  const [business, customer, settings] = await Promise.all([
    prisma.business.findUnique({ where: { id: businessId } }),
    prisma.customer.findUnique({ where: { id: customerId } }),
    prisma.agentSettings.findUnique({ where: { businessId } }),
  ]);

  if (!business || !customer || !settings?.rebookAgentEnabled) return;

  const raw = buildMessage(
    settings.rebookMessage,
    customer.name,
    business.name,
    business.bookingLink ?? ''
  );
  const message = await personalizeMessage(raw, customer.name, business.name, 'Just finished their appointment today');

  try {
    const sid = await sendSMS(formatPhone(customer.phone), message);
    await prisma.sMSLog.create({
      data: { businessId, customerId, messageType: 'rebook', message, twilioSid: sid },
    });
    await prisma.agentLog.create({
      data: {
        businessId,
        agentType: 'rebook',
        customerId,
        action: `Rebook SMS sent to ${customer.name}`,
        status: 'success',
      },
    });
  } catch (err: any) {
    await prisma.agentLog.create({
      data: {
        businessId,
        agentType: 'rebook',
        customerId,
        action: 'Rebook SMS failed',
        status: 'failed',
        metadata: err.message,
      },
    });
  }
}

// Called after a visit is logged — sends rebook message immediately
export function scheduleRebookMessage(businessId: string, customerId: string): void {
  // Small delay so it doesn't fire the same second the visit is logged
  setTimeout(() => sendRebookMessage(businessId, customerId), 5000);
}
