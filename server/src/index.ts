import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import customerRoutes from './routes/customers';
import agentRoutes from './routes/agents';
import analyticsRoutes from './routes/analytics';
import stripeRoutes from './routes/stripe';
import googleRoutes from './routes/google';
import voiceRoutes from './routes/voice';
import inboxRoutes from './routes/inbox';
import { startScheduler } from './agents/scheduler';

const app = express();
const PORT = process.env.PORT || 4000;

// Stripe webhook needs raw body
app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), (req, res, next) => {
  (req as any).rawBody = req.body;
  next();
});

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173', credentials: true }));
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/agents', agentRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/stripe', stripeRoutes);
app.use('/api/google', googleRoutes);
app.use('/api/voice', voiceRoutes);
app.use('/api/inbox', inboxRoutes);

app.get('/api/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

app.listen(PORT, () => {
  console.log(`ReviveAI server running on http://localhost:${PORT}`);
  startScheduler();
});
