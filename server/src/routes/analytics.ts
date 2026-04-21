import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  const businessId = req.businessId!;
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [
    totalCustomers,
    newCustomers30d,
    totalSMS,
    sms7d,
    reviewRequests,
    winbackSent,
    rebookSent,
    totalReviews,
    lowStarReviews,
    avgRating,
    recentLogs,
    smsByType,
    smsTimeline,
  ] = await Promise.all([
    prisma.customer.count({ where: { businessId } }),
    prisma.customer.count({ where: { businessId, createdAt: { gte: thirtyDaysAgo } } }),
    prisma.sMSLog.count({ where: { businessId } }),
    prisma.sMSLog.count({ where: { businessId, sentAt: { gte: sevenDaysAgo } } }),
    prisma.sMSLog.count({ where: { businessId, messageType: { in: ['review_request', 'review_followup'] } } }),
    prisma.sMSLog.count({ where: { businessId, messageType: { in: ['winback_30', 'winback_60', 'winback_90'] } } }),
    prisma.sMSLog.count({ where: { businessId, messageType: 'rebook' } }),
    prisma.googleReview.count({ where: { businessId } }),
    prisma.googleReview.count({ where: { businessId, rating: { lt: 4 } } }),
    prisma.googleReview.aggregate({ where: { businessId }, _avg: { rating: true } }),
    prisma.agentLog.findMany({ where: { businessId }, orderBy: { createdAt: 'desc' }, take: 20 }),
    prisma.sMSLog.groupBy({ by: ['messageType'], where: { businessId }, _count: { id: true } }),
    // Daily SMS volume for last 30 days
    prisma.$queryRaw<Array<{ date: string; count: number }>>`
      SELECT date(sentAt) as date, count(*) as count
      FROM SMSLog
      WHERE businessId = ${businessId}
        AND sentAt >= ${thirtyDaysAgo.toISOString()}
      GROUP BY date(sentAt)
      ORDER BY date ASC
    `,
  ]);

  res.json({
    overview: {
      totalCustomers,
      newCustomers30d,
      totalSMS,
      sms7d,
    },
    agents: {
      reviewRequests,
      winbackSent,
      rebookSent,
    },
    reputation: {
      totalReviews,
      lowStarReviews,
      avgRating: Math.round((avgRating._avg.rating ?? 0) * 10) / 10,
    },
    recentLogs,
    smsByType: smsByType.map((s) => ({ type: s.messageType, count: s._count.id })),
    smsTimeline,
  });
});

export default router;
