import { Router } from 'express';
import multer from 'multer';
import { parse } from 'csv-parse/sync';
import { prisma } from '../lib/prisma';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { scheduleReviewRequest } from '../agents/review-agent';
import { scheduleRebookMessage } from '../agents/rebook-agent';
import { checkCustomerLimit } from '../middleware/subscription';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.get('/', requireAuth, async (req: AuthRequest, res) => {
  const { search, page = '1', limit = '50' } = req.query as Record<string, string>;
  const skip = (Number(page) - 1) * Number(limit);

  const where: any = { businessId: req.businessId! };
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { phone: { contains: search } },
      { email: { contains: search } },
    ];
  }

  const [customers, total] = await Promise.all([
    prisma.customer.findMany({ where, orderBy: { lastVisit: 'desc' }, skip, take: Number(limit) }),
    prisma.customer.count({ where }),
  ]);

  res.json({ customers, total, page: Number(page), pages: Math.ceil(total / Number(limit)) });
});

router.post('/', requireAuth, async (req: AuthRequest, res) => {
  const canAdd = await checkCustomerLimit(req.businessId!);
  if (!canAdd) return res.status(403).json({ error: 'Customer limit reached. Please upgrade your plan.' });

  const { name, phone, email, lastVisit } = req.body;
  if (!name || !phone) return res.status(400).json({ error: 'Name and phone are required' });

  try {
    const customer = await prisma.customer.create({
      data: {
        businessId: req.businessId!,
        name,
        phone,
        email: email || null,
        lastVisit: lastVisit ? new Date(lastVisit) : null,
      },
    });
    res.status(201).json(customer);
  } catch (err: any) {
    if (err.code === 'P2002') return res.status(409).json({ error: 'A customer with that phone number already exists' });
    throw err;
  }
});

router.post('/upload', requireAuth, upload.single('file'), async (req: AuthRequest, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const records = parse(req.file.buffer.toString(), {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, string>[];

  let imported = 0, skipped = 0;
  const errors: string[] = [];

  for (const row of records) {
    const name = row.name || row.Name || row.NAME;
    const phone = row.phone || row.Phone || row.PHONE || row.phone_number;
    const email = row.email || row.Email || row.EMAIL;
    const lastVisit = row.last_visit || row['Last Visit'] || row.lastVisit || row.date;

    if (!name || !phone) { skipped++; continue; }

    try {
      await prisma.customer.upsert({
        where: { businessId_phone: { businessId: req.businessId!, phone } },
        update: { name, email: email || null, lastVisit: lastVisit ? new Date(lastVisit) : undefined },
        create: {
          businessId: req.businessId!,
          name,
          phone,
          email: email || null,
          lastVisit: lastVisit ? new Date(lastVisit) : null,
        },
      });
      imported++;
    } catch {
      errors.push(`Failed to import: ${name} (${phone})`);
      skipped++;
    }
  }

  res.json({ imported, skipped, errors: errors.slice(0, 10) });
});

router.get('/:id', requireAuth, async (req: AuthRequest, res) => {
  const customer = await prisma.customer.findFirst({
    where: { id: req.params.id, businessId: req.businessId! },
    include: { smsLogs: { orderBy: { sentAt: 'desc' }, take: 20 } },
  });
  if (!customer) return res.status(404).json({ error: 'Not found' });
  res.json(customer);
});

router.patch('/:id', requireAuth, async (req: AuthRequest, res) => {
  const { name, phone, email, lastVisit } = req.body;
  const customer = await prisma.customer.updateMany({
    where: { id: req.params.id, businessId: req.businessId! },
    data: { name, phone, email, lastVisit: lastVisit ? new Date(lastVisit) : undefined },
  });
  if (customer.count === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ success: true });
});

router.delete('/:id', requireAuth, async (req: AuthRequest, res) => {
  const deleted = await prisma.customer.deleteMany({
    where: { id: req.params.id, businessId: req.businessId! },
  });
  if (deleted.count === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ success: true });
});

// Log a new visit — triggers Review and Rebook agents
router.post('/:id/visit', requireAuth, async (req: AuthRequest, res) => {
  const customer = await prisma.customer.findFirst({
    where: { id: req.params.id, businessId: req.businessId! },
  });
  if (!customer) return res.status(404).json({ error: 'Not found' });

  await prisma.customer.update({
    where: { id: req.params.id },
    data: { lastVisit: new Date(), totalVisits: { increment: 1 } },
  });

  scheduleReviewRequest(req.businessId!, req.params.id);
  scheduleRebookMessage(req.businessId!, req.params.id);

  res.json({ success: true, message: 'Visit logged. Review request scheduled in 2h, rebook message queued.' });
});

export default router;
