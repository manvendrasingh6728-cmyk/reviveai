import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();

router.post('/register', async (req, res) => {
  const { name, email, password, phone } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });

  const existing = await prisma.business.findUnique({ where: { email } });
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  const passwordHash = await bcrypt.hash(password, 12);
  const business = await prisma.business.create({
    data: { name, email, passwordHash, phone: phone ?? null },
  });

  // Create default agent settings
  await prisma.agentSettings.create({ data: { businessId: business.id } });

  const token = jwt.sign({ businessId: business.id, email }, process.env.JWT_SECRET!, { expiresIn: '7d' });

  res.status(201).json({
    token,
    business: { id: business.id, name: business.name, email: business.email, subscriptionTier: business.subscriptionTier },
  });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const business = await prisma.business.findUnique({ where: { email } });
  if (!business) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(password, business.passwordHash);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  const token = jwt.sign({ businessId: business.id, email }, process.env.JWT_SECRET!, { expiresIn: '7d' });

  res.json({
    token,
    business: {
      id: business.id,
      name: business.name,
      email: business.email,
      subscriptionTier: business.subscriptionTier,
      subscriptionStatus: business.subscriptionStatus,
    },
  });
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  const business = await prisma.business.findUnique({
    where: { id: req.businessId! },
    select: {
      id: true, name: true, email: true, phone: true, website: true,
      bookingLink: true, googlePlaceId: true, subscriptionTier: true,
      subscriptionStatus: true, createdAt: true,
      googleAccessToken: true,
    },
  });
  if (!business) return res.status(404).json({ error: 'Not found' });

  res.json({
    ...business,
    googleConnected: !!business.googleAccessToken,
    googleAccessToken: undefined,
  });
});

router.patch('/me', requireAuth, async (req: AuthRequest, res) => {
  const { name, phone, website, bookingLink, googlePlaceId, alertEmail } = req.body;

  const business = await prisma.business.update({
    where: { id: req.businessId! },
    data: { name, phone, website, bookingLink, googlePlaceId },
    select: { id: true, name: true, email: true, phone: true, website: true, bookingLink: true, googlePlaceId: true },
  });

  if (alertEmail !== undefined) {
    await prisma.agentSettings.upsert({
      where: { businessId: req.businessId! },
      update: { alertEmail },
      create: { businessId: req.businessId!, alertEmail },
    });
  }

  res.json(business);
});

export default router;
