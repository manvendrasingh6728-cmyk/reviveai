import { prisma } from '../lib/prisma';
import { fetchReviews, getMailer } from '../lib/google';
import { generateReviewResponse } from '../lib/anthropic';

export async function runReputationMonitor(businessId: string): Promise<void> {
  const [business, settings] = await Promise.all([
    prisma.business.findUnique({ where: { id: businessId } }),
    prisma.agentSettings.findUnique({ where: { businessId } }),
  ]);

  if (!business || !settings?.reputationMonitorEnabled) return;
  if (!business.googleAccessToken) return;

  const reviews = await fetchReviews(businessId);

  for (const review of reviews) {
    // Skip if already stored
    const existing = await prisma.googleReview.findUnique({
      where: { reviewId: review.reviewId },
    });
    if (existing) continue;

    const aiResponse = review.rating < 4
      ? await generateReviewResponse(review.text ?? '', review.rating, business.name)
      : null;

    await prisma.googleReview.create({
      data: {
        businessId,
        reviewId: review.reviewId,
        authorName: review.authorName,
        rating: review.rating,
        text: review.text ?? '',
        publishedAt: review.publishedAt,
        aiResponse: aiResponse ?? undefined,
      },
    });

    // Alert owner for reviews under 4 stars
    if (review.rating < 4 && !existing?.alertSent) {
      await sendAlertToOwner(business, review, aiResponse ?? '');
      await prisma.googleReview.updateMany({
        where: { reviewId: review.reviewId },
        data: { alertSent: true },
      });
      await prisma.agentLog.create({
        data: {
          businessId,
          agentType: 'reputation',
          action: `Low-star review alert sent: ${review.authorName} (${review.rating}★)`,
          status: 'success',
          metadata: JSON.stringify({ rating: review.rating, reviewId: review.reviewId }),
        },
      });
    }
  }
}

async function sendAlertToOwner(
  business: { email: string; name: string },
  review: { authorName: string; rating: number; text?: string },
  aiResponse: string
): Promise<void> {
  const mailer = getMailer();
  const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);

  await mailer.sendMail({
    from: process.env.SMTP_USER,
    to: business.email,
    subject: `⚠️ New ${review.rating}-star review on Google — Action Suggested`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
        <h2 style="color:#ef4444">New Low-Star Review Alert</h2>
        <p>A new review was posted on your Google Business profile for <strong>${business.name}</strong>.</p>
        <div style="background:#fef2f2;border-left:4px solid #ef4444;padding:16px;margin:16px 0;border-radius:4px">
          <p><strong>${review.authorName}</strong> — ${stars}</p>
          <p style="color:#374151">${review.text ?? '(No text provided)'}</p>
        </div>
        <h3 style="color:#1e40af">💡 AI-Suggested Response</h3>
        <div style="background:#eff6ff;border-left:4px solid #3b82f6;padding:16px;border-radius:4px">
          <p style="color:#1e3a5f">${aiResponse}</p>
        </div>
        <p style="color:#6b7280;font-size:14px">Log in to your ReviveAI dashboard to respond directly.</p>
      </div>
    `,
  });
}

export async function runMonitorForAllBusinesses(): Promise<void> {
  const businesses = await prisma.business.findMany({
    where: {
      subscriptionStatus: 'active',
      subscriptionTier: { in: ['growth', 'pro'] },
      googleAccessToken: { not: null },
    },
    select: { id: true },
  });
  await Promise.allSettled(businesses.map((b) => runReputationMonitor(b.id)));
}
