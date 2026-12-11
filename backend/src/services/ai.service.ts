import { prisma } from '../config/database';
import { env } from '../config/env';
import { verifyConversationMember } from './conversation.service';
import { BadRequestError, ForbiddenError } from '../utils/errors';
import { sanitizePlainText } from '../utils/crypto';

async function requireAiConsent(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, aiConsentGranted: true },
  });
  if (!user?.aiConsentGranted) {
    throw new ForbiddenError(
      'AI Assistant requires your explicit consent before processing messages. Enable AI consent in the assistant panel.',
    );
  }
}

async function callExternalAi(prompt: string): Promise<{ text: string; provider: 'gemini' | 'openai' } | null> {
  if (env.GEMINI_API_KEY) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.6, maxOutputTokens: 350 },
          }),
        },
      );
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const out = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (out) return { text: out, provider: 'gemini' };
      }
    } catch {
      // Fall back cleanly if external call fails
    }
  }

  if (env.OPENAI_API_KEY) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'You are VYBE AI, a concise, helpful social messaging assistant. Keep responses brief and natural.',
            },
            { role: 'user', content: prompt },
          ],
          max_tokens: 350,
          temperature: 0.6,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const out = json.choices?.[0]?.message?.content?.trim();
        if (out) return { text: out, provider: 'openai' };
      }
    } catch {
      // Fall back cleanly
    }
  }

  return null;
}

export async function getAiConsentStatus(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { aiConsentGranted: true },
  });
  return {
    consentGranted: Boolean(user?.aiConsentGranted),
    externalProviderConfigured: Boolean(env.GEMINI_API_KEY || env.OPENAI_API_KEY),
  };
}

export async function setAiConsent(userId: string, granted: boolean) {
  await prisma.user.update({
    where: { id: userId },
    data: { aiConsentGranted: granted },
  });
  return { consentGranted: granted };
}

export async function summarizeMissedMessages(userId: string, conversationId: string) {
  await requireAiConsent(userId);
  const membership = await verifyConversationMember(userId, conversationId);

  const recentMessages = await prisma.message.findMany({
    where: {
      conversationId,
      deletedAt: null,
      type: 'TEXT',
      ...(membership.lastReadAt ? { createdAt: { gt: membership.lastReadAt } } : {}),
    },
    include: {
      sender: {
        select: {
          username: true,
          profile: { select: { displayName: true } },
        },
      },
    },
    orderBy: { createdAt: 'asc' },
    take: 40,
  });

  // If no unread messages exist, summarize the latest 12 messages as a catch-up recap
  const messagesToSummarize =
    recentMessages.length > 0
      ? recentMessages
      : await prisma.message.findMany({
          where: { conversationId, deletedAt: null, type: 'TEXT' },
          include: {
            sender: {
              select: {
                username: true,
                profile: { select: { displayName: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 12,
        }).then((list) => [...list].reverse());

  if (messagesToSummarize.length === 0) {
    return {
      summary: 'No messages to summarize in this conversation yet.',
      messageCount: 0,
      participants: [] as string[],
      provider: 'local' as const,
    };
  }

  const transcript = messagesToSummarize
    .map(
      (m) =>
        `${m.sender.profile?.displayName || m.sender.username}: ${m.content || ''}`,
    )
    .join('\n');

  const external = await callExternalAi(
    `Summarize the key points from these chat messages in 3 concise bullet points:\n\n${transcript}`,
  );

  const participants = Array.from(
    new Set(messagesToSummarize.map((m) => m.sender.profile?.displayName || m.sender.username)),
  );

  if (external) {
    return {
      summary: external.text,
      messageCount: messagesToSummarize.length,
      participants,
      provider: external.provider,
    };
  }

  // Deterministic local summary fallback when external API keys are not configured
  const highlights = messagesToSummarize
    .slice(-4)
    .map((m) => `• ${m.sender.profile?.displayName || m.sender.username}: "${(m.content || '').slice(0, 90)}"`)
    .join('\n');

  return {
    summary: `${messagesToSummarize.length} message(s) from ${participants.join(', ')}.\nRecent highlights:\n${highlights}`,
    messageCount: messagesToSummarize.length,
    participants,
    provider: 'local' as const,
  };
}

export async function runAiAssist(
  userId: string,
  input: {
    mode: 'grammar' | 'rewrite' | 'translate' | 'smart_replies' | 'starters';
    text?: string;
    tone: 'casual' | 'friendly' | 'professional' | 'poetic';
    targetLanguage: string;
    conversationId?: string;
  },
) {
  await requireAiConsent(userId);

  if (input.conversationId) {
    await verifyConversationMember(userId, input.conversationId);
  }

  const cleanText = input.text ? sanitizePlainText(input.text) : '';

  if (['grammar', 'rewrite', 'translate'].includes(input.mode) && !cleanText) {
    throw new BadRequestError('Please enter text for the assistant to process');
  }

  if (input.mode === 'grammar') {
    const ext = await callExternalAi(
      `Fix spelling and grammar while keeping the original voice. Return only the corrected sentence:\n"${cleanText}"`,
    );
    if (ext) return { result: ext.text, suggestions: [] as string[], provider: ext.provider };

    const fixed = cleanText.charAt(0).toUpperCase() + cleanText.slice(1).replace(/\bi\b/g, 'I');
    return {
      result: /[.!?]$/.test(fixed) ? fixed : `${fixed}.`,
      suggestions: [] as string[],
      provider: 'local' as const,
    };
  }

  if (input.mode === 'rewrite') {
    const ext = await callExternalAi(
      `Rewrite this chat message in a ${input.tone} tone. Return only the rewritten message:\n"${cleanText}"`,
    );
    if (ext) return { result: ext.text, suggestions: [] as string[], provider: ext.provider };

    const toneWrappers: Record<string, string> = {
      casual: `Hey — ${cleanText}`,
      friendly: `${cleanText} ✨`,
      professional: `Hello, ${cleanText.charAt(0).toLowerCase() + cleanText.slice(1)}`,
      poetic: `Across the starlit feed: ${cleanText} 🌙`,
    };
    return {
      result: toneWrappers[input.tone] || cleanText,
      suggestions: [] as string[],
      provider: 'local' as const,
    };
  }

  if (input.mode === 'translate') {
    const ext = await callExternalAi(
      `Translate the following chat message into ${input.targetLanguage}. Return only the translation:\n"${cleanText}"`,
    );
    if (ext) return { result: ext.text, suggestions: [] as string[], provider: ext.provider };

    return {
      result: `[${input.targetLanguage} translation requires GEMINI_API_KEY or OPENAI_API_KEY configured] ${cleanText}`,
      suggestions: [] as string[],
      provider: 'local' as const,
    };
  }

  if (input.mode === 'smart_replies') {
    let lastMsgText = cleanText;
    if (!lastMsgText && input.conversationId) {
      const latest = await prisma.message.findFirst({
        where: { conversationId: input.conversationId, deletedAt: null, type: 'TEXT' },
        orderBy: { createdAt: 'desc' },
        select: { content: true },
      });
      lastMsgText = latest?.content || '';
    }

    const ext = await callExternalAi(
      `Given the last chat message "${lastMsgText}", suggest 3 short natural replies separated by newlines.`,
    );
    if (ext) {
      const suggestions = ext.text
        .split('\n')
        .map((s) => s.replace(/^[-*\d.)\s]+/, '').trim())
        .filter(Boolean)
        .slice(0, 3);
      return { result: '', suggestions, provider: ext.provider };
    }

    const lower = lastMsgText.toLowerCase();
    const suggestions = lower.includes('?')
      ? ['Sounds good to me!', 'Let me check and get right back to you ✨', 'Count me in!']
      : ['Love that energy 🔥', 'Tell me more!', 'On the same wavelength ✨'];
    return { result: '', suggestions, provider: 'local' as const };
  }

  // Conversation starters
  const ext = await callExternalAi(
    'Suggest 3 fun, engaging conversation starters for friends in a futuristic social chat app, separated by newlines.',
  );
  if (ext) {
    const suggestions = ext.text
      .split('\n')
      .map((s) => s.replace(/^[-*\d.)\s]+/, '').trim())
      .filter(Boolean)
      .slice(0, 3);
    return { result: '', suggestions, provider: ext.provider };
  }

  return {
    result: '',
    suggestions: [
      'What soundtrack matches your mood right now? 🎧',
      'If you could teleport into any digital universe tonight, where are we going? ✨',
      'Drop one highlight from today!',
    ],
    provider: 'local' as const,
  };
}
