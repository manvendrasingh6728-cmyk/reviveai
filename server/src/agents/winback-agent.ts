import { prisma } from '../lib/prisma';
import { sendSMS, formatPhone } from '../lib/twilio';
import { personalizeMessage } from '../lib/anthropic';

function buildMessage(template: string, name: string, business: string, link: string): string {
  return template
    .replace(/{name}/g, name)
    .replace(/{business}/g, business)
    .replace(/{link}/g, link || '');
}

interface WinbackBucket {
  days: 30 | 60 | 90;
  messageType: 'winback_30' | 'winback_60' | 'winback_90';
  templateKey: 'winback30Message' | 'winback60Message' | 'winback90Message';
}

const BUCKETS: WinbackBucket[] = [
  { days: 30, messageType: 'winback_30', templateKey: 'winback30Message' },
  { days: 60, messageType: 'winback_60', templateKey: 'winback60Message' },
  { days: 90, messageType: 'winback_90', templateKey: 'winback90Message' },
];

export async function runWinbackAgent(businessId: string): Promise<void> {
  const [business, settings] = await Promise.all([
    prisma.business.findUnique({ where: { id: businessId } }),
    prisma.agentSettings.findUnique({ where: { businessId } }),
  ]);

  if (!business || !settings?.winbackAgentEnabled) return;

  const now = new Date();

  for (const bucket of BUCKETS) {
    const windowStart = new Date(now.getTime() - (bucket.days + 1) * 24 * 60 * 60 * 1000);
    const windowEnd = new Date(now.getTime() - (bucket.days - 1) * 24 * 60 * 60 * 1000);

    const customers = await prisma.customer.findMany({
      where: {
        businessId,
        lastVisit: { gte: windowStart, lte: windowEnd },
      },
    });

    for (const customer of customers) {
      // Skip if already winbacked at this milestone
      const alreadySent = await prisma.sMSLog.findFirst({
        where: { businessId, customerId: customer.id, messageType: bucket.messageType },
      });
      if (alreadySent) continue;

      const template = settings[bucket.templateKey];
      const bookingLink = business.bookingLink ?? '';
      const raw = buildMessage(template, customer.name, business.name, bookingLink);
      const message = await personalizeMessage(
        raw,
        customer.name,
        business.name,
        `Customer hasn't visited in ${bucket.days} days`
      );

      try {
        const sid = await sendSMS(formatPhone(customer.phone), message);
        await prisma.sMSLog.create({
          data: { businessId, customerId: customer.id, messageType: bucket.messageType, message, twilioSid: sid },
        });
        await prisma.agentLog.create({
          data: {
            businessId,
            agentType: 'winback',
            customerId: customer.id,
            action: `Winback SMS (${bucket.days}d) sent to ${customer.name}`,
            status: 'success',
            metadata: JSON.stringify({ days: bucket.days }),
          },
        });
      } catch (err: any) {
        await prisma.agentLog.create({
          data: {
            businessId,
            agentType: 'winback',
            customerId: customer.id,
            action: `Winback SMS (${bucket.days}d) failed`,
            status: 'failed',
            metadata: err.message,
          },
        });
      }
    }
  }
}

export async function runWinbackForAllBusinesses(): Promise<void> {
  const businesses = await prisma.business.findMany({
    where: { subscriptionStatus: 'active', subscriptionTier: { in: ['growth', 'pro'] } },
    select: { id: true },
  });
  await Promise.allSettled(businesses.map((b) => runWinbackAgent(b.id)));
}
