import 'dotenv/config';
import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '5mb' }));

  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && (origin === 'https://localhost' || origin === 'capacitor://localhost' || origin.startsWith('http://localhost'))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'family-finance', currency: 'INR' });
  });

  // Consented AI-based Financial Summary (uses anonymized category aggregates only, never PII)
  app.post('/api/ai/insights', async (req, res) => {
    try {
      const { consent, summary } = req.body ?? {};
      if (consent !== true) {
        res.status(400).json({ error: 'Explicit user consent is required before generating AI financial insights.' });
        return;
      }
      if (!summary || typeof summary !== 'object') {
        res.status(400).json({ error: 'Aggregated monthly summary payload is required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini API key is not configured in Settings > Secrets. Using built-in deterministic insights.',
        });
        return;
      }

      const safeSummary = {
        monthLabel: String(summary.monthLabel ?? '').slice(0, 40),
        totalIncomeINR: Number(summary.totalIncomeINR ?? 0),
        totalExpenseINR: Number(summary.totalExpenseINR ?? 0),
        netSavingsINR: Number(summary.netSavingsINR ?? 0),
        monthlyBudgetINR: Number(summary.monthlyBudgetINR ?? 0),
        previousMonthExpenseINR: Number(summary.previousMonthExpenseINR ?? 0),
        topCategories: Array.isArray(summary.topCategories)
          ? summary.topCategories.slice(0, 8).map((c: { category?: unknown; amountINR?: unknown }) => ({
              category: String(c.category ?? '').slice(0, 40),
              amountINR: Number(c.amountINR ?? 0),
            }))
          : [],
        upcomingBillsINR: Number(summary.upcomingBillsINR ?? 0),
        pendingNeedsINR: Number(summary.pendingNeedsINR ?? 0),
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analyze this Indian household's monthly financial summary (all amounts in Indian Rupees ₹ INR) and provide 4 concise, practical, truthful observations and savings suggestions based strictly on the provided numbers. Never invent statistics or guarantee returns. Summary JSON: ${JSON.stringify(safeSummary)}`,
        config: {
          systemInstruction:
            'You are a prudent Indian household finance advisor. Always format amounts in Indian Rupees (₹ with Indian comma grouping like ₹12,500). Return JSON only matching the schema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING, description: 'One concise summary sentence for the month.' },
              observations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 to 4 actionable, data-grounded insights in INR.',
              },
              savingsTip: { type: Type.STRING, description: 'One practical household savings tip for next month.' },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim() || '{}');
      res.json(parsed);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to generate AI financial insights.';
      res.status(500).json({ error: msg });
    }
  });

  // Receipt OCR / Extraction via Gemini Multimodal
  app.post('/api/ai/scan-receipt', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || !imageBase64 || typeof mimeType !== 'string' || !mimeType.startsWith('image/')) {
        res.status(400).json({ error: 'Valid base64 image and mimeType are required.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'Gemini API key is not configured in Settings > Secrets.',
        });
        return;
      }

      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            {
              text: 'Extract the expense details from this Indian receipt image. Return total amount in INR (number), merchant name, brief item description, date (YYYY-MM-DD if visible else empty string), and best matching category from: Groceries, Vegetables and Fruits, Milk and Dairy, Household Items, Electricity, Water, Gas, Mobile and Internet, Rent, School Fees, Education, Medical and Healthcare, Medicines, Transportation, Petrol and Diesel, Vehicle Maintenance, Clothing, Shopping, Eating Out, Entertainment, Travel, EMI and Loans, Insurance, Personal Expenses, Gifts, Religious Expenses, Home Maintenance, Miscellaneous.',
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              merchant: { type: Type.STRING },
              amountINR: { type: Type.NUMBER },
              date: { type: Type.STRING },
              category: { type: Type.STRING },
              description: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim() || '{}');
      res.json(parsed);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to scan receipt.';
      res.status(500).json({ error: msg });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Family Finance server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
