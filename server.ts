import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|invalid api key/i.test(raw)) {
    return {
      status: 400,
      message: 'API কী সঠিক নয়। অনুগ্রহ করে Settings > Secrets প্যানেলে GEMINI_API_KEY যাচাই করুন।',
    };
  }
  if (/PERMISSION_DENIED|403/i.test(raw)) {
    return {
      status: 403,
      message: 'এই API কী-তে প্রয়োজনীয় অনুমতি নেই। অনুগ্রহ করে Settings > Secrets প্যানেলে কী যাচাই করুন।',
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      message: 'এই মুহূর্তে কোটা সীমা পূর্ণ হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।',
    };
  }
  return {
    status: 500,
    message: raw || 'সার্ভারে এআই প্রসেসিং ব্যর্থ হয়েছে। আবার চেষ্টা করুন।',
  };
}

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

const app = express();
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/agent/suggest-ideas', async (req, res) => {
  const niche = clampString(req.body?.niche, 80) || 'সাধারণ তথ্য ও টেক';
  const language = req.body?.language === 'en' ? 'en' : 'bn';

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'সার্ভারে GEMINI_API_KEY কনফিগার করা নেই।' });
    return;
  }

  try {
    const prompt =
      language === 'en'
        ? `Suggest 4 high-retention, curiosity-driven YouTube Shorts topic ideas for the niche "${niche}". Keep each topic concise (5-12 words) and ready to turn into a 20-35 second Short.`
        : `"${niche}" নিশের জন্য ৪টি আকর্ষণীয় ও ভাইরাল হওয়ার মতো ইউটিউব শর্টস ভিডিওর টপিক আইডিয়া বাংলায় দাও। প্রতিটি টপিক সংক্ষিপ্ত (৫-১২ শব্দ) ও ২০-৩৫ সেকেন্ডের শর্টসের উপযোগী হতে হবে।`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        language === 'en'
          ? 'You are a YouTube Shorts strategist. Return strictly valid JSON array of objects with title and hook.'
          : 'তুমি একজন দক্ষ YouTube Shorts কনটেন্ট স্ট্র্যাটেজিস্ট। শুধু বাংলায় পরিষ্কার ও সাবলীল JSON অ্যারে রিটার্ন করো।',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              hook: { type: 'string' },
            },
            required: ['title', 'hook'],
          },
        },
      },
    });

    const parsed = JSON.parse(interaction.output_text?.trim() || '[]');
    res.json({ ideas: Array.isArray(parsed) ? parsed.slice(0, 4) : [] });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/agent/plan', async (req, res) => {
  const topic = clampString(req.body?.topic, 300);
  const niche = clampString(req.body?.niche, 80) || 'সাধারণ';
  const tone = clampString(req.body?.tone, 60) || 'আকর্ষণীয় ও তথ্যবহুল';
  const language = req.body?.language === 'en' ? 'en' : req.body?.language === 'mixed' ? 'mixed' : 'bn';
  const rawDuration = Number(req.body?.durationSec);
  const durationSec = Number.isFinite(rawDuration) ? Math.min(58, Math.max(12, Math.round(rawDuration))) : 24;
  const sceneCount = durationSec <= 18 ? 3 : durationSec <= 35 ? 4 : 5;

  if (!topic) {
    res.status(400).json({ error: 'অনুগ্রহ করে ভিডিওর বিষয় (Topic) লিখুন।' });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'সার্ভারে GEMINI_API_KEY কনফিগার করা নেই।' });
    return;
  }

  const languageRule =
    language === 'en'
      ? 'Write ALL text (title, description, hashtags, tags, narrationScript, scenes, pinnedComment) in natural, punchy English.'
      : language === 'mixed'
        ? 'Write natural conversational Banglish/Bengali (easy everyday Bangla mixed with common English keywords where creators naturally use them) for title, description, narrationScript, scenes, and pinnedComment. Keep hashtags in English + optional Bangla.'
        : 'Write ALL text (title, description, hashtags, tags, narrationScript, scenes, pinnedComment) in crisp, natural, modern Bengali (বাংলা). Include #Shorts and a mix of Bengali/English high-reach hashtags.';

  const targetWords = Math.round(durationSec * 2.1);

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        `Topic: ${topic}`,
        `Niche: ${niche}`,
        `Tone: ${tone}`,
        `Target Duration: ${durationSec} seconds (~${targetWords} spoken words total)`,
        `Required Scenes: ${sceneCount} sequential vertical 9:16 scenes whose durationSec values sum to ${durationSec}.`,
        'Create a complete YouTube Shorts production package ready for voiceover, vertical video rendering, and direct YouTube upload.',
      ].join('\n'),
      system_instruction: [
        'You are an expert YouTube Shorts producer and SEO strategist.',
        languageRule,
        'Rules:',
        '- title: Catchy, curiosity-driven, under 90 characters, never clickbait lies, do not stuff 5 hashtags inside title.',
        '- description: 2-4 crisp lines summarizing value + a natural subscribe/comment call to action + relevant hashtags at the bottom.',
        '- hashtags: 5 to 8 concise hashtags starting with #. Always include "#Shorts".',
        '- tags: 8 to 12 short YouTube Studio keyword tags (no # symbol).',
        '- narrationScript: The exact natural voiceover script matching the scenes joined seamlessly, with zero stage directions or brackets or markdown.',
        '- scenes: Exact scene breakdown. Each headline should be bold and short (3-6 words) for big vertical subtitle cards. Each caption should be 1 crisp short line (6-14 words). narrationPart is the exact spoken line for that scene.',
        '- categoryId: Choose the best YouTube Data API categoryId string ("22" People & Blogs, "24" Entertainment, "27" Education, "28" Science & Technology, "26" Howto & Style, "20" Gaming, "25" News & Politics).',
        '- motion: Choose from "zoom_in", "zoom_out", "pan_up", "pan_left".',
      ].join('\n'),
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            description: { type: 'string' },
            hashtags: {
              type: 'array',
              items: { type: 'string' },
            },
            tags: {
              type: 'array',
              items: { type: 'string' },
            },
            pinnedComment: { type: 'string' },
            categoryId: { type: 'string' },
            narrationScript: { type: 'string' },
            scenes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  label: { type: 'string' },
                  headline: { type: 'string' },
                  caption: { type: 'string' },
                  narrationPart: { type: 'string' },
                  durationSec: { type: 'number' },
                  motion: {
                    type: 'string',
                    enum: ['zoom_in', 'zoom_out', 'pan_up', 'pan_left'],
                  },
                },
                required: ['id', 'label', 'headline', 'caption', 'narrationPart', 'durationSec', 'motion'],
              },
            },
          },
          required: ['title', 'description', 'hashtags', 'tags', 'pinnedComment', 'categoryId', 'narrationScript', 'scenes'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'এআই থেকে কোনো স্ক্রিপ্ট পাওয়া যায়নি। আবার চেষ্টা করুন।' });
      return;
    }

    const parsed = JSON.parse(rawText);
    const hashtags: string[] = Array.isArray(parsed.hashtags)
      ? Array.from(
          new Set([
            '#Shorts',
            ...parsed.hashtags
              .map((h: unknown) => String(h).trim().replace(/\s+/g, ''))
              .filter(Boolean)
              .map((h: string) => (h.startsWith('#') ? h : `#${h}`)),
          ])
        ).slice(0, 10)
      : ['#Shorts'];

    res.json({
      plan: {
        title: clampString(parsed.title, 100) || topic.slice(0, 95),
        description: clampString(parsed.description, 4500),
        hashtags,
        tags: Array.isArray(parsed.tags)
          ? parsed.tags.map((t: unknown) => String(t).trim().replace(/^#/, '')).filter(Boolean).slice(0, 15)
          : ['shorts'],
        pinnedComment: clampString(parsed.pinnedComment, 400),
        categoryId: /^\d+$/.test(String(parsed.categoryId || '')) ? String(parsed.categoryId) : '22',
        narrationScript: clampString(parsed.narrationScript, 2500),
        scenes: Array.isArray(parsed.scenes)
          ? parsed.scenes.map((s: Record<string, unknown>, idx: number) => ({
              id: Number(s.id) || idx + 1,
              label: clampString(s.label, 32) || `Scene ${idx + 1}`,
              headline: clampString(s.headline, 80),
              caption: clampString(s.caption, 180),
              narrationPart: clampString(s.narrationPart, 600),
              durationSec: Math.max(3, Math.min(20, Number(s.durationSec) || Math.round(durationSec / sceneCount))),
              motion:
                s.motion === 'zoom_out' || s.motion === 'pan_up' || s.motion === 'pan_left' ? s.motion : 'zoom_in',
            }))
          : [],
      },
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/agent/voice', async (req, res) => {
  const text = clampString(req.body?.text, 2200);
  const requestedVoice = clampString(req.body?.voice, 24);
  const voice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Kore';
  const language = req.body?.language === 'en' ? 'en-US' : 'bn-BD';
  const style =
    clampString(req.body?.style, 120) ||
    (language === 'en-US'
      ? 'Engaging, energetic YouTube Shorts narrator, crisp pacing'
      : 'উদ্যমী, স্পষ্ট ও আকর্ষণীয় বাংলা ইউটিউব শর্টস নারেটর');

  if (!text) {
    res.status(400).json({ error: 'ভয়েসওভার তৈরির জন্য স্ক্রিপ্ট প্রয়োজন।' });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({ error: 'সার্ভারে GEMINI_API_KEY কনফিগার করা নেই।' });
    return;
  }

  try {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language,
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'ভয়েসওভার অডিও তৈরি হয়নি। স্ক্রিপ্টটি ছোট করে আবার চেষ্টা করুন।' });
      return;
    }

    res.json({
      mimeType: audio.mime_type || 'audio/wav',
      audioBase64: audio.data,
      voice,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist', 'index.html'));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ShortsPilot AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
