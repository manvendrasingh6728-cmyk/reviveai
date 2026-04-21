import Stripe from 'stripe';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2024-06-20',
});

export const PLANS = {
  starter: {
    name: 'Starter',
    priceId: process.env.STRIPE_STARTER_PRICE_ID!,
    price: 49,
    limits: { customers: 500, smsPerMonth: 1000 },
    features: [
      'Up to 500 customers',
      'Review Agent',
      'Rebook Agent',
      '1,000 SMS/month',
      'Basic analytics',
    ],
  },
  growth: {
    name: 'Growth',
    priceId: process.env.STRIPE_GROWTH_PRICE_ID!,
    price: 99,
    limits: { customers: 2000, smsPerMonth: 5000 },
    features: [
      'Up to 2,000 customers',
      'All 4 AI Agents',
      '5,000 SMS/month',
      'Reputation Monitor',
      'Advanced analytics',
      'Priority support',
    ],
  },
  pro: {
    name: 'Pro',
    priceId: process.env.STRIPE_PRO_PRICE_ID!,
    price: 199,
    limits: { customers: -1, smsPerMonth: -1 },
    features: [
      'Unlimited customers',
      'All 4 AI Agents',
      'Unlimited SMS',
      'White-label option',
      'API access',
      'Dedicated support',
    ],
  },
};
