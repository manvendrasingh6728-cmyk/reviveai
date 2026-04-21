import Anthropic from '@anthropic-ai/sdk';

export const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

export async function generateSMS(prompt: string): Promise<string> {
  const msg = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 300,
    messages: [{ role: 'user', content: prompt }],
  });
  const block = msg.content[0];
  return block.type === 'text' ? block.text.trim() : '';
}

export async function generateReviewResponse(
  reviewText: string,
  rating: number,
  businessName: string
): Promise<string> {
  const msg = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 400,
    system:
      'You are a professional customer service manager. Write a polite, empathetic, and professional response to a Google review on behalf of the business owner. Keep responses under 150 words. Be genuine and avoid sounding generic.',
    messages: [
      {
        role: 'user',
        content: `Business: ${businessName}\nReview rating: ${rating}/5\nReview text: "${reviewText}"\n\nWrite a response to this review.`,
      },
    ],
  });
  const block = msg.content[0];
  return block.type === 'text' ? block.text.trim() : '';
}

export async function personalizeMessage(
  template: string,
  customerName: string,
  businessName: string,
  extraContext?: string
): Promise<string> {
  const prompt = `You are an SMS marketing specialist. Make this message more personal and compelling while keeping the same core offer and staying under 160 characters. Keep the {link} placeholder exactly as-is.

Template: "${template}"
Customer name: ${customerName}
Business name: ${businessName}
${extraContext ? `Extra context: ${extraContext}` : ''}

Return ONLY the improved message text, nothing else.`;

  const msg = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 200,
    messages: [{ role: 'user', content: prompt }],
  });
  const block = msg.content[0];
  return block.type === 'text' ? block.text.trim() : template;
}
