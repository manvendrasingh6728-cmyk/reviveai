export interface Business {
  id: string;
  name: string;
  email: string;
  phone?: string;
  website?: string;
  bookingLink?: string;
  googlePlaceId?: string;
  googleConnected: boolean;
  subscriptionTier: 'free' | 'starter' | 'growth' | 'pro';
  subscriptionStatus: string;
  createdAt: string;
}

export interface Customer {
  id: string;
  businessId: string;
  name: string;
  phone: string;
  email?: string;
  lastVisit?: string;
  totalVisits: number;
  createdAt: string;
  smsLogs?: SMSLog[];
}

export interface SMSLog {
  id: string;
  customerId: string;
  messageType: string;
  message: string;
  status: string;
  sentAt: string;
}

export interface AgentSettings {
  id: string;
  businessId: string;
  reviewAgentEnabled: boolean;
  reviewGoogleLink?: string;
  reviewMessage: string;
  reviewFollowUpMsg: string;
  winbackAgentEnabled: boolean;
  winback30Message: string;
  winback60Message: string;
  winback90Message: string;
  rebookAgentEnabled: boolean;
  rebookMessage: string;
  reputationMonitorEnabled: boolean;
  alertEmail?: string;
}

export interface AgentLog {
  id: string;
  agentType: string;
  customerId?: string;
  action: string;
  status: 'success' | 'failed';
  metadata?: string;
  createdAt: string;
}

export interface GoogleReview {
  id: string;
  reviewId: string;
  authorName: string;
  rating: number;
  text?: string;
  publishedAt: string;
  alertSent: boolean;
  aiResponse?: string;
  createdAt: string;
}

export interface AnalyticsData {
  overview: { totalCustomers: number; newCustomers30d: number; totalSMS: number; sms7d: number };
  agents: { reviewRequests: number; winbackSent: number; rebookSent: number };
  reputation: { totalReviews: number; lowStarReviews: number; avgRating: number };
  recentLogs: AgentLog[];
  smsByType: Array<{ type: string; count: number }>;
  smsTimeline: Array<{ date: string; count: number }>;
}

export interface Plan {
  id: string;
  name: string;
  price: number;
  features: string[];
  limits: { customers: number; smsPerMonth: number };
}

// ─── Feature: Missed Call Text Back + Two-Way Inbox ──────────────────────────

export interface InboxMessage {
  id: string;
  businessId: string;
  fromPhone: string;
  toPhone: string;
  body: string;
  direction: 'inbound' | 'outbound';
  type: 'missed_call_reply' | 'inbound_sms' | 'outbound_sms';
  read: boolean;
  twilioSid?: string;
  createdAt: string;
}

export interface Conversation {
  phone: string;
  lastMessage: string;
  lastAt: string;
  unread: number;
  direction: string;
}

// ─── Feature: AI Receptionist ────────────────────────────────────────────────

export interface CallLog {
  id: string;
  businessId: string;
  callerPhone: string;
  callSid: string;
  duration?: number;
  status: string;
  transcript?: string;
  summary?: string;
  appointmentBooked: boolean;
  createdAt: string;
}

export interface ReceptionistSettings {
  id: string;
  businessId: string;
  twilioNumber?: string;
  enabled: boolean;
  greeting: string;
  businessHours?: string;
  faqs?: string;
  afterHoursMsg: string;
  missedCallEnabled: boolean;
  missedCallMessage: string;
}
