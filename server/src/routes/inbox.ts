import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { sendSMS } from '../lib/twilio';

const router = Router();

// ─── GET /api/inbox — list all conversations grouped by caller phone ──────────
router.get('/', requireAuth, async (req: AuthRequest, res) => {
  const businessId = req.businessId!;

  // Get the latest message per unique caller phone
  const messages = await prisma.inboxMessage.findMany({
    where: { businessId },
    orderBy: { createdAt: 'desc' },
  });

  // Group by caller phone number
  const conversations = new Map<string, {
    phone: string;
    lastMessage: string;
    lastAt: Date;
    unread: number;
    direction: string;
  }>();

  for (const msg of messages) {
    const phone = msg.direction === 'inbound' ? msg.fromPhone : msg.toPhone;
    if (!conversations.has(phone)) {
      conversations.set(phone, {
        phone,
        lastMessage: msg.body,
        lastAt: msg.createdAt,
        unread: 0,
        direction: msg.direction,
      });
    }
    if (!msg.read && msg.direction === 'inbound') {
      const conv = conversations.get(phone)!;
      conv.unread++;
      conversations.set(phone, conv);
    }
  }

  const totalUnread = await prisma.inboxMessage.count({
    where: { businessId, direction: 'inbound', read: false },
  });

  res.json({
    conversations: Array.from(conversations.values()).sort(
      (a, b) => b.lastAt.getTime() - a.lastAt.getTime()
    ),
    totalUnread,
  });
});

// ─── GET /api/inbox/:phone — messages for a specific phone number ─────────────
router.get('/:phone', requireAuth, async (req: AuthRequest, res) => {
  const businessId = req.businessId!;
  const phone = decodeURIComponent(req.params.phone);

  const messages = await prisma.inboxMessage.findMany({
    where: {
      businessId,
      OR: [{ fromPhone: phone }, { toPhone: phone }],
    },
    orderBy: { createdAt: 'asc' },
  });

  // Mark inbound messages as read
  await prisma.inboxMessage.updateMany({
    where: { businessId, fromPhone: phone, direction: 'inbound', read: false },
    data: { read: true },
  });

  res.json(messages);
});

// ─── POST /api/inbox/:phone/reply — send an outbound SMS reply ─────────────────
router.post('/:phone/reply', requireAuth, async (req: AuthRequest, res) => {
  const businessId = req.businessId!;
  const toPhone = decodeURIComponent(req.params.phone);
  const { message } = req.body;

  if (!message?.trim()) return res.status(400).json({ error: 'Message is required' });

  // Get the Twilio number for this business
  const settings = await prisma.receptionistSettings.findUnique({
    where: { businessId },
    select: { twilioNumber: true },
  });

  if (!settings?.twilioNumber) {
    return res.status(400).json({ error: 'No Twilio number configured. Set it in Receptionist Settings.' });
  }

  try {
    const sid = await sendSMS(toPhone, message);

    const saved = await prisma.inboxMessage.create({
      data: {
        businessId,
        fromPhone: settings.twilioNumber,
        toPhone,
        body: message,
        direction: 'outbound',
        type: 'outbound_sms',
        read: true,
        twilioSid: sid,
      },
    });

    res.json(saved);
  } catch (err: any) {
    res.status(500).json({ error: `Failed to send SMS: ${err.message}` });
  }
});

// ─── DELETE /api/inbox/:phone — delete a conversation ─────────────────────────
router.delete('/:phone', requireAuth, async (req: AuthRequest, res) => {
  const businessId = req.businessId!;
  const phone = decodeURIComponent(req.params.phone);

  await prisma.inboxMessage.deleteMany({
    where: {
      businessId,
      OR: [{ fromPhone: phone }, { toPhone: phone }],
    },
  });

  res.json({ success: true });
});

// ─── GET /api/inbox/calls/logs — call log history ─────────────────────────────
router.get('/calls/logs', requireAuth, async (req: AuthRequest, res) => {
  const { page = '1' } = req.query as Record<string, string>;
  const skip = (Number(page) - 1) * 20;

  const [logs, total] = await Promise.all([
    prisma.callLog.findMany({
      where: { businessId: req.businessId! },
      orderBy: { createdAt: 'desc' },
      skip,
      take: 20,
    }),
    prisma.callLog.count({ where: { businessId: req.businessId! } }),
  ]);

  res.json({ logs, total });
});

// ─── GET /api/inbox/calls/:id — single call log with transcript ───────────────
router.get('/calls/:id', requireAuth, async (req: AuthRequest, res) => {
  const log = await prisma.callLog.findFirst({
    where: { id: req.params.id, businessId: req.businessId! },
  });
  if (!log) return res.status(404).json({ error: 'Not found' });
  res.json(log);
});

// ─── GET /api/inbox/receptionist/settings ─────────────────────────────────────
router.get('/receptionist/settings', requireAuth, async (req: AuthRequest, res) => {
  const settings = await prisma.receptionistSettings.upsert({
    where: { businessId: req.businessId! },
    update: {},
    create: { businessId: req.businessId! },
  });
  res.json(settings);
});

// ─── PATCH /api/inbox/receptionist/settings ───────────────────────────────────
router.patch('/receptionist/settings', requireAuth, async (req: AuthRequest, res) => {
  const settings = await prisma.receptionistSettings.upsert({
    where: { businessId: req.businessId! },
    update: req.body,
    create: { businessId: req.businessId!, ...req.body },
  });
  res.json(settings);
});

export default router;
