import { Response, NextFunction } from 'express';
import { AuthRequest } from './auth';
import { prisma } from '../lib/prisma';
import { PLANS } from '../lib/stripe';

export function requirePlan(...allowedTiers: string[]) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    const business = await prisma.business.findUnique({
      where: { id: req.businessId! },
      select: { subscriptionTier: true, subscriptionStatus: true },
    });

    const tier = business?.subscriptionTier ?? 'free';
    const active = business?.subscriptionStatus === 'active';

    if (!active && tier !== 'free') {
      return res.status(402).json({ error: 'Subscription inactive. Please update your billing.' });
    }
    if (!allowedTiers.includes(tier)) {
      return res.status(403).json({
        error: `This feature requires a ${allowedTiers.join(' or ')} plan.`,
        upgradeRequired: true,
      });
    }
    next();
  };
}

export async function checkCustomerLimit(businessId: string): Promise<boolean> {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { subscriptionTier: true },
  });
  const tier = business?.subscriptionTier ?? 'free';
  if (tier === 'pro') return true;

  const plan = PLANS[tier as keyof typeof PLANS];
  if (!plan) return false;

  const count = await prisma.customer.count({ where: { businessId } });
  return count < plan.limits.customers;
}
