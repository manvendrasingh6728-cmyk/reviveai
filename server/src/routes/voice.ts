import { Router, Request, Response } from 'express';
import express from 'express';
import twilio from 'twilio';
import { prisma } from '../lib/prisma';
import { handleMissedCall, handleInboundSMS } from '../services/missed-call';
import {
  initConversation,
  addTurn,
  processCallerSpeech,
  finalizeCall,
} from '../services/ai-receptionist';

const router = Router();

// Twilio sends form-encoded webhooks — must parse before JSON middleware
router.use(express.urlencoded({ extended: false }));

const VoiceResponse = twilio.twiml.VoiceResponse;
const VOICE = 'Polly.Joanna';

function twimlResponse(res: Response, twiml: twilio.twiml.VoiceResponse): void {
  res.set('Content-Type', 'text/xml');
  res.send(twiml.toString());
}

// ─── Incoming call ────────────────────────────────────────────────────────────
// Twilio calls this URL when a call arrives on the business's Twilio number.
// If AI Receptionist is enabled, greet the caller; otherwise just ring through.
router.post('/incoming', async (req: Request, res: Response) => {
  const callSid: string = req.body.CallSid;
  const callerPhone: string = req.body.From;
  const twilioNumber: string = req.body.To;
  const twiml = new VoiceResponse();

  try {
    const settings = await prisma.receptionistSettings.findFirst({
      where: { twilioNumber },
      include: { business: { select: { id: true, name: true } } },
    });

    if (!settings?.enabled) {
      // Receptionist disabled — just ring (no TwiML action, Twilio will try next fallback)
      twiml.say({ voice: VOICE }, 'Thank you for calling. Please hold while we connect you.');
      return twimlResponse(res, twiml);
    }

    const greeting = settings.greeting
      .replace(/{business}/g, settings.business.name)
      .replace(/{name}/g, 'there');

    initConversation(callSid, settings.business.id);
    addTurn(callSid, 'receptionist', greeting);

    const gather = twiml.gather({
      input: ['speech'],
      action: `${process.env.SERVER_URL || 'http://localhost:4000'}/api/voice/gather`,
      method: 'POST',
      speechTimeout: 'auto',
      speechModel: 'phone_call',
      timeout: 8,
    });
    gather.say({ voice: VOICE }, greeting);

    // Fallback if caller doesn't speak
    twiml.say({ voice: VOICE }, "I didn't catch that. Please call back and I'll be happy to help!");
    twiml.hangup();
  } catch {
    twiml.say({ voice: VOICE }, 'Thank you for calling. Please hold while we connect you.');
  }

  twimlResponse(res, twiml);
});

// ─── Gather (speech input from caller) ────────────────────────────────────────
router.post('/gather', async (req: Request, res: Response) => {
  const callSid: string = req.body.CallSid;
  const callerPhone: string = req.body.From;
  const speechResult: string = req.body.SpeechResult || '';
  const twiml = new VoiceResponse();

  if (!speechResult.trim()) {
    twiml.say({ voice: VOICE }, "I'm sorry, I didn't hear anything. Could you please repeat that?");
    const gather = twiml.gather({
      input: ['speech'],
      action: `${process.env.SERVER_URL || 'http://localhost:4000'}/api/voice/gather`,
      method: 'POST',
      speechTimeout: 'auto',
      timeout: 8,
    });
    gather.say({ voice: VOICE }, 'Go ahead — how can I help you?');
    return twimlResponse(res, twiml);
  }

  try {
    const result = await processCallerSpeech(callSid, speechResult, callerPhone);

    if (result.action === 'end_call' || result.action === 'take_message') {
      twiml.say({ voice: VOICE }, result.message);
      twiml.hangup();
    } else if (result.action === 'book_appointment') {
      twiml.say({ voice: VOICE }, result.message);
      twiml.say({ voice: VOICE }, "We've noted your request. Is there anything else I can help you with?");
      const gather = twiml.gather({
        input: ['speech'],
        action: `${process.env.SERVER_URL || 'http://localhost:4000'}/api/voice/gather`,
        method: 'POST',
        speechTimeout: 'auto',
        timeout: 8,
      });
      gather.say({ voice: VOICE }, '');
    } else {
      const gather = twiml.gather({
        input: ['speech'],
        action: `${process.env.SERVER_URL || 'http://localhost:4000'}/api/voice/gather`,
        method: 'POST',
        speechTimeout: 'auto',
        timeout: 8,
      });
      gather.say({ voice: VOICE }, result.message);
      // Fallback if silence
      twiml.say({ voice: VOICE }, "Thank you for calling. Have a great day!");
      twiml.hangup();
    }
  } catch {
    twiml.say({ voice: VOICE }, "I apologize for the trouble. Please call back and we'll assist you.");
    twiml.hangup();
  }

  twimlResponse(res, twiml);
});

// ─── Call status callback ─────────────────────────────────────────────────────
// Twilio calls this when a call ends or changes status.
// Used to: (a) trigger missed-call auto-text, (b) finalize AI receptionist transcript.
router.post('/status-callback', async (req: Request, res: Response) => {
  const callSid: string = req.body.CallSid;
  const callStatus: string = req.body.CallStatus; // no-answer | busy | failed | completed
  const callerPhone: string = req.body.From;
  const twilioNumber: string = req.body.To;
  const callDuration = parseInt(req.body.CallDuration || '0', 10);

  // Missed call — send auto-text
  if (['no-answer', 'busy', 'failed'].includes(callStatus)) {
    setTimeout(() => handleMissedCall(twilioNumber, callerPhone), 5000); // 5s delay
  }

  // Call completed — finalize AI receptionist transcript
  if (callStatus === 'completed') {
    await finalizeCall(callSid, callerPhone, callDuration);
  }

  res.sendStatus(204);
});

// ─── Inbound SMS webhook ──────────────────────────────────────────────────────
// Twilio calls this when a text arrives on the business's Twilio number.
router.post('/sms-webhook', async (req: Request, res: Response) => {
  const from: string = req.body.From;
  const to: string = req.body.To;
  const body: string = req.body.Body || '';
  const smsSid: string = req.body.SmsSid || '';

  await handleInboundSMS(to, from, body, smsSid);

  // Return empty TwiML — no auto-reply (owner replies manually from inbox)
  res.set('Content-Type', 'text/xml');
  res.send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
});

export default router;
