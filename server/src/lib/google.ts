import { google } from 'googleapis';
import { prisma } from './prisma';

export function getOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID!,
    process.env.GOOGLE_CLIENT_SECRET!,
    process.env.GOOGLE_REDIRECT_URI!
  );
}

export function getAuthUrl(businessId: string): string {
  const oauth2Client = getOAuthClient();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: [
      'https://www.googleapis.com/auth/business.manage',
      'https://www.googleapis.com/auth/plus.business.manage',
    ],
    state: businessId,
    prompt: 'consent',
  });
}

export async function exchangeCode(code: string) {
  const oauth2Client = getOAuthClient();
  const { tokens } = await oauth2Client.getToken(code);
  return tokens;
}

export interface GoogleReviewData {
  reviewId: string;
  authorName: string;
  rating: number;
  text: string;
  publishedAt: Date;
}

export async function fetchReviews(businessId: string): Promise<GoogleReviewData[]> {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: { googleAccessToken: true, googleRefreshToken: true, googlePlaceId: true },
  });

  if (!business?.googleAccessToken || !business?.googlePlaceId) return [];

  const oauth2Client = getOAuthClient();
  oauth2Client.setCredentials({
    access_token: business.googleAccessToken,
    refresh_token: business.googleRefreshToken ?? undefined,
  });

  // Refresh token if needed
  const { credentials } = await oauth2Client.refreshAccessToken();
  if (credentials.access_token !== business.googleAccessToken) {
    await prisma.business.update({
      where: { id: businessId },
      data: { googleAccessToken: credentials.access_token },
    });
    oauth2Client.setCredentials(credentials);
  }

  try {
    const mybusiness = google.mybusinessaccountmanagement({ version: 'v1', auth: oauth2Client });
    const accountsRes = await mybusiness.accounts.list();
    const accountName = accountsRes.data.accounts?.[0]?.name;
    if (!accountName) return [];

    const reviewsApi = google.mybusinessreviews({ version: 'v1', auth: oauth2Client });
    const res = await (reviewsApi as any).accounts.locations.reviews.list({
      parent: `${accountName}/locations/${business.googlePlaceId}`,
      pageSize: 50,
    });

    return (res.data.reviews || []).map((r: any) => ({
      reviewId: r.reviewId,
      authorName: r.reviewer?.displayName ?? 'Anonymous',
      rating: ratingToNumber(r.starRating),
      text: r.comment ?? '',
      publishedAt: new Date(r.createTime),
    }));
  } catch {
    return [];
  }
}

function ratingToNumber(star: string): number {
  const map: Record<string, number> = {
    ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5,
  };
  return map[star] ?? 0;
}

export function getMailer() {
  const nodemailer = require('nodemailer');
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}
