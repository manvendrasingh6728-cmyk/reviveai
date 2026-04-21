import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { getAuthUrl, exchangeCode } from '../lib/google';
import { requireAuth, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/connect', requireAuth, (req: AuthRequest, res) => {
  const url = getAuthUrl(req.businessId!);
  res.json({ url });
});

router.get('/callback', async (req, res) => {
  const { code, state: businessId } = req.query as { code: string; state: string };
  if (!code || !businessId) return res.redirect(`${process.env.CLIENT_URL}/settings?google=error`);

  try {
    const tokens = await exchangeCode(code);
    await prisma.business.update({
      where: { id: businessId },
      data: {
        googleAccessToken: tokens.access_token,
        googleRefreshToken: tokens.refresh_token ?? null,
      },
    });
    res.redirect(`${process.env.CLIENT_URL}/settings?google=connected`);
  } catch {
    res.redirect(`${process.env.CLIENT_URL}/settings?google=error`);
  }
});

router.delete('/disconnect', requireAuth, async (req: AuthRequest, res) => {
  await prisma.business.update({
    where: { id: req.businessId! },
    data: { googleAccessToken: null, googleRefreshToken: null, googlePlaceId: null },
  });
  res.json({ success: true });
});

export default router;
