import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const STUDY_PACK_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    flashcards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: { type: Type.STRING, description: 'Either "qa" or "cloze"' },
          front: {
            type: Type.STRING,
            description:
              'Concise active-recall prompt or cloze statement using [[answer]] syntax and $LaTeX$ math when needed.',
          },
          back: {
            type: Type.STRING,
            description: 'High-yield answer with $LaTeX$ formulas if applicable.',
          },
          tags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          isRedIcon: {
            type: Type.BOOLEAN,
            description: 'True if this card tests a high-yield red-icon / repeat NEET PG fact.',
          },
          isSpotter: {
            type: Type.BOOLEAN,
            description: 'True if this card tests a visual spotter, named sign, graph shift, or slide morphology.',
          },
        },
        required: ['type', 'front', 'back', 'tags'],
      },
    },
    mcqs: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          vignette: {
            type: Type.STRING,
            description: 'NEET PG / INI-CET style clinical case vignette ending in a focused question.',
          },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exactly 4 distinct clinical answer choices.',
          },
          correctIndex: {
            type: Type.INTEGER,
            description: '0-based index (0 to 3) of the single best answer.',
          },
          explanation: {
            type: Type.STRING,
            description: 'Concise mechanistic rationale explaining why the answer is right and distractors are wrong.',
          },
          highYieldPearl: {
            type: Type.STRING,
            description: 'One-sentence exam take-home pearl.',
          },
          subjectTag: {
            type: Type.STRING,
          },
          isRedIcon: {
            type: Type.BOOLEAN,
          },
        },
        required: ['vignette', 'options', 'correctIndex', 'explanation', 'highYieldPearl'],
      },
    },
    tableDrills: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          columns: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          rows: {
            type: Type.ARRAY,
            items: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
        },
        required: ['title', 'columns', 'rows'],
      },
    },
  },
  required: ['flashcards', 'mcqs', 'tableDrills'],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.post('/api/study/generate', async (req: Request, res: Response) => {
    try {
      const {
        chapterTitle,
        cleanedText,
        startPage,
        endPage,
        subjectName,
        subjectTier,
        subjectDirective,
        drillFocusAreas,
        detectedTopics,
      } = req.body ?? {};

      if (typeof cleanedText !== 'string' || cleanedText.trim().length < 40) {
        res.status(400).json({
          error: 'Not enough readable text extracted from the selected pages to build a study pack.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets, or use Build Drills for instant offline decks.',
        });
        return;
      }

      const truncatedText = cleanedText.slice(0, 24000);
      const safeTitle =
        typeof chapterTitle === 'string' ? chapterTitle.slice(0, 140) : 'Revision Chapter';
      const safeSubject =
        typeof subjectName === 'string' ? subjectName.slice(0, 80) : 'Medical Revision';
      const safeDirective =
        typeof subjectDirective === 'string' && subjectDirective.trim()
          ? subjectDirective.slice(0, 900)
          : 'Generate high-yield NEET PG active recall cards, clinical vignettes, and comparison table drills.';

      const focusBlock =
        Array.isArray(drillFocusAreas) && drillFocusAreas.length > 0
          ? `\nPriority Focus Areas for ${safeSubject}:\n- ${drillFocusAreas
              .slice(0, 8)
              .map((f) => String(f).slice(0, 120))
              .join('\n- ')}`
          : '';

      const detectedBlock =
        Array.isArray(detectedTopics) && detectedTopics.length > 0
          ? `\nDetected High-Yield Topics on These Pages (prioritize testing these):\n${detectedTopics
              .slice(0, 16)
              .map((t: Record<string, unknown>) => {
                const term = String(t.matchedTerm ?? '').slice(0, 60);
                const cat = String(t.category ?? '').slice(0, 40);
                const angle = String(t.questionAngle ?? '').slice(0, 110);
                return `- [${cat}] ${term}${angle ? ` — ${angle}` : ''}`;
              })
              .join('\n')}`
          : '';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Subject: ${safeSubject} (NEET PG Tier ${subjectTier ?? 2})\nChapter: ${safeTitle} (Pages ${startPage ?? 1}–${endPage ?? 1})${detectedBlock}\n\nCleaned medical workbook notes:\n${truncatedText}`,
        config: {
          systemInstruction:
            `You are a senior NEET PG / INI-CET medical faculty examiner specializing in ${safeSubject}.\n` +
            `Subject-Specific Extraction Rules:\n${safeDirective}${focusBlock}\n\n` +
            'From the provided cleaned revision workbook notes and detected high-yield topics, generate a high-yield study pack containing:\n' +
            '- 6 atomic flashcards (mix of "qa" and "cloze" using [[blank]] syntax; format equations in LaTeX $...$ or $$...$$; set isRedIcon: true on must-know exam repeats and isSpotter: true on image/diagram/curve/sign spotters).\n' +
            '- 4 clinical vignette MCQs with 4 realistic options, 0-based correctIndex, mechanistic explanation, and 1-line highYieldPearl.\n' +
            '- 1 to 2 crisp comparison tables (3-4 columns, 3-5 rows) suitable for fill-in-the-cell table drills.\n' +
            'Stay strictly grounded in the provided notes and established medical facts.',
          responseMimeType: 'application/json',
          responseSchema: STUDY_PACK_SCHEMA,
        },
      });

      const rawJson = (response.text ?? '').trim();
      if (!rawJson) {
        res.status(502).json({ error: 'Model returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawJson);
      res.json(parsed);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Study pack generation failed.';
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      console.error('Gemini study generation error:', err);
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FolioMed server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
