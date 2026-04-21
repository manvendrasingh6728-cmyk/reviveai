import { Router, Request, Response } from 'express';
import { stripe, PLANS } from '../lib/stripe';
import { prisma } from '../lib/prisma';
import { requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();

router.post('/create-checkout', requireAuth, async (req: AuthRequest, res) => {
  const { tier } = req.body as { tier: 'starter' | 'growth' | 'pro' };
  const plan = PLANS[tier];
  if (!plan) return res.status(400).json({ error: 'Invalid plan' });

  const business = await prisma.business.findUnique({
    where: { id: req.businessId! },
    select: { email: true, stripeCustomerId: true, name: true },
  });
  if (!business) return res.status(404).json({ error: 'Business not found' });

  let customerId = business.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({ email: business.email, name: business.name });
    customerId = customer.id;
    await prisma.business.update({ where: { id: req.businessId! }, data: { stripeCustomerId: customerId } });
  }

  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: 'subscription',
    payment_method_types: ['card'],
    line_items: [{ price: plan.priceId, quantity: 1 }],
    success_url: `${process.env.CLIENT_URL}/dashboard?upgraded=true`,
    cancel_url: `${process.env.CLIENT_URL}/billing`,
    metadata: { businessId: req.businessId!, tier },
  });

  res.json({ url: session.url });
});

router.post('/create-portal', requireAuth, async (req: AuthRequest, res) => {
  const business = await prisma.business.findUnique({
    where: { id: req.businessId! },
    select: { stripeCustomerId: true },
  });

  if (!business?.stripeCustomerId) return res.status(400).json({ error: 'No billing account found' });

  const session = await stripe.billingPortal.sessions.create({
    customer: business.stripeCustomerId,
    return_url: `${process.env.CLIENT_URL}/billing`,
  });

  res.json({ url: session.url });
});

router.post('/webhook', async (req: Request, res: Response) => {
  const sig = req.headers['stripe-signature'] as string;
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return res.status(400).send('Webhook signature verification failed');
  }

  const tierFromPriceId = (priceId: string): string => {
    if (priceId === PLANS.starter.priceId) return 'starter';
    if (priceId === PLANS.growth.priceId) return 'growth';
    if (priceId === PLANS.pro.priceId) return 'pro';
    return 'free';
  };

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as any;
      const { businessId, tier } = session.metadata;
      await prisma.business.update({
        where: { id: businessId },
        data: { subscriptionId: session.subscription, subscriptionTier: tier, subscriptionStatus: 'active' },
      });
      break;
    }
    case 'customer.subscription.updated': {
      const sub = event.data.object as any;
      const business = await prisma.business.findFirst({ where: { stripeCustomerId: sub.customer } });
      if (business) {
        const tier = tierFromPriceId(sub.items.data[0]?.price?.id);
        await prisma.business.update({
          where: { id: business.id },
          data: { subscriptionStatus: sub.status, subscriptionTier: tier },
        });
      }
      break;
    }
    case 'customer.subscription.deleted': {
      const sub = event.data.object as any;
      await prisma.business.updateMany({
        where: { stripeCustomerId: sub.customer as string },
        data: { subscriptionStatus: 'inactive', subscriptionTier: 'free' },
      });
      break;
    }
  }

  res.json({ received: true });
});

router.get('/plans', (_req, res) => {
  res.json(
    Object.entries(PLANS).map(([key, plan]) => ({
      id: key,
      name: plan.name,
      price: plan.price,
      features: plan.features,
      limits: plan.limits,
    }))
  );
});

export default router;
