import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { runWinbackAgent } from '../agents/winback-agent';
import { runReputationMonitor } from '../agents/reputation-monitor';
import { sendReviewRequest } from '../agents/review-agent';
import { sendRebookMessage } from '../agents/rebook-agent';

const router = Router();

router.get('/settings', requireAuth, async (req: AuthRequest, res) => {
  const settings = await prisma.agentSettings.upsert({
    where: { businessId: req.businessId! },
    update: {},
    create: { businessId: req.businessId! },
  });
  res.json(settings);
});

router.patch('/settings', requireAuth, async (req: AuthRequest, res) => {
  const settings = await prisma.agentSettings.upsert({
    where: { businessId: req.businessId! },
    update: req.body,
    create: { businessId: req.businessId!, ...req.body },
  });
  res.json(settings);
});

router.get('/logs', requireAuth, async (req: AuthRequest, res) => {
  const { agentType, page = '1' } = req.query as Record<string, string>;
  const skip = (Number(page) - 1) * 50;

  const where: any = { businessId: req.businessId! };
  if (agentType) where.agentType = agentType;

  const [logs, total] = await Promise.all([
    prisma.agentLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip, take: 50 }),
    prisma.agentLog.count({ where }),
  ]);

  res.json({ logs, total });
});

// Manual trigger endpoints
router.post('/trigger/winback', requireAuth, async (req: AuthRequest, res) => {
  await runWinbackAgent(req.businessId!);
  res.json({ success: true, message: 'Winback agent run complete' });
});

router.post('/trigger/reputation', requireAuth, async (req: AuthRequest, res) => {
  await runReputationMonitor(req.businessId!);
  res.json({ success: true, message: 'Reputation monitor run complete' });
});

router.post('/trigger/review/:customerId', requireAuth, async (req: AuthRequest, res) => {
  await sendReviewRequest(req.businessId!, req.params.customerId);
  res.json({ success: true, message: 'Review request sent' });
});

router.post('/trigger/rebook/:customerId', requireAuth, async (req: AuthRequest, res) => {
  await sendRebookMessage(req.businessId!, req.params.customerId);
  res.json({ success: true, message: 'Rebook message sent' });
});

// Reviews list
router.get('/reviews', requireAuth, async (req: AuthRequest, res) => {
  const { minRating, page = '1' } = req.query as Record<string, string>;
  const skip = (Number(page) - 1) * 20;

  const where: any = { businessId: req.businessId! };
  if (minRating) where.rating = { gte: Number(minRating) };

  const [reviews, total] = await Promise.all([
    prisma.googleReview.findMany({ where, orderBy: { publishedAt: 'desc' }, skip, take: 20 }),
    prisma.googleReview.count({ where }),
  ]);

  res.json({ reviews, total });
});

export default router;
