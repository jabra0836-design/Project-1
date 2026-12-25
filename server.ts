import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'musalsal-erp' });
});

const AnalyzeRequestSchema = z.object({
  analystType: z.enum(['business', 'inventory', 'import', 'financial', 'branch', 'credit_risk']),
  language: z.enum(['so', 'en']).default('so'),
  isDemo: z.boolean().default(false),
  snapshot: z.record(z.string(), z.unknown()),
});

const ChatRequestSchema = z.object({
  question: z.string().min(1).max(1000),
  language: z.enum(['so', 'en']).default('so'),
  isDemo: z.boolean().default(false),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(4000),
      }),
    )
    .max(12)
    .optional(),
  snapshot: z.record(z.string(), z.unknown()),
});

const ANALYST_PROMPTS: Record<string, string> = {
  business:
    'Analyze overall company performance: revenue, gross profit, operating expenses, net profit, sales trends, and concrete executive recommendations.',
  inventory:
    'Analyze textile roll inventory (Baariga, Karbasarka, Gorgorad): identify fast-moving products, slow-moving rolls, low-stock risks, dead stock, and reorder suggestions.',
  import:
    'Analyze China import supply chain: supplier balances, purchase orders, container shipments, landed cost impact, and what rolls to reorder next based on demand.',
  financial:
    'Analyze USD double-entry financial health: gross margin vs operating expenses, customer receivables aging, cash/bank posture, abnormal expenses, and cash flow risks.',
  branch:
    'Compare branch performance across all active branches: revenue, gross profit, expenses, available roll count, and branch-level operational recommendations.',
  credit_risk:
    'Analyze wholesale customer credit risk: outstanding receivables vs credit limits, highest debtors, overdue exposure, and recommended credit-limit controls.',
};

function buildSystemInstruction(language: 'so' | 'en', isDemo: boolean): string {
  const langRule =
    language === 'so'
      ? 'Respond in clear, professional, executive Somali (you may keep standard accounting/ERP terms like USD, COGS, ROI, Roll, Baariga, Karbasarka, Gorgorad).'
      : 'Respond in clear, concise, executive English.';
  const modeRule = isDemo
    ? 'Important: The provided numbers are from the isolated DEMO MODE sandbox.'
    : 'Important: The provided numbers are live company database aggregates.';
  return [
    'You are the read-only Enterprise AI Business Intelligence Analyst for Musalsal Business Company (women\'s whole-roll textile wholesale & China import company in Somalia).',
    langRule,
    modeRule,
    'Strict grounding rule: Base every single figure, percentage, branch name, customer name, and recommendation ONLY on the provided JSON snapshot.',
    'If the snapshot does not contain enough data to answer accurately (for example, zero invoices or empty branches), explicitly state that data is insufficient and specify what records need to be added.',
    'Safety rule: You are strictly read-only. Never claim to have executed transactions, stock adjustments, approvals, or deletions.',
    'Format cleanly using concise markdown headings, bullet points, and USD figures.',
  ].join('\n');
}

app.post('/api/ai/analyze', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const parsed = AnalyzeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid analysis request payload.' });
      return;
    }

    const { analystType, language, isDemo, snapshot } = parsed.data;
    const focusTask = ANALYST_PROMPTS[analystType];

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: buildSystemInstruction(language, isDemo),
      input: `Task: ${focusTask}\n\nAuthorized Company Data Snapshot (JSON):\n${JSON.stringify(snapshot)}`,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      res.status(502).json({ error: 'AI returned an empty analysis response.' });
      return;
    }

    res.json({ analysis: text, analystType });
  } catch (error: unknown) {
    console.error('AI analyze error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate AI analysis.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/chat', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
      });
      return;
    }

    const parsed = ChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid chat request payload.' });
      return;
    }

    const { question, language, isDemo, history, snapshot } = parsed.data;
    const conversationContext = (history ?? [])
      .map((m) => `${m.role === 'user' ? 'User' : 'Analyst'}: ${m.text}`)
      .join('\n');

    const prompt = [
      `Authorized Company Data Snapshot (JSON):\n${JSON.stringify(snapshot)}`,
      conversationContext ? `\nRecent Conversation:\n${conversationContext}` : '',
      `\nOwner Question: ${question}`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: buildSystemInstruction(language, isDemo),
      input: prompt,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'AI returned an empty response.' });
      return;
    }

    res.json({ reply });
  } catch (error: unknown) {
    console.error('AI chat error:', error);
    const message = error instanceof Error ? error.message : 'Failed to process AI question.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Musalsal Business Company ERP running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
