import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

const MAX_BASE64_LENGTH = 20 * 1024 * 1024; // ~15MB binary

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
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

const EXTRACTION_PROMPT = `You are a precision academic timetable parser.
Inspect the provided class schedule / semester routine image or PDF page and extract EVERY scheduled class, time slot, day row, institution header, and course-teacher legend table into strict structured JSON.

Critical rules:
1. Extract the exact time slot headers in chronological order (e.g., "08:00 AM - 08:50 AM", "08:50 AM - 09:40 AM", ...).
2. Extract the exact day row labels in order (e.g., "SUN", "MON", "TUES", "WED", "THU").
3. For each class cell in the grid:
   - Identify its exact 0-based \`startSlotIndex\` matching the timeSlots array.
   - Identify its exact \`colSpan\` (e.g., 1 for a single period, 2 for a double period, 3 for a 3-period lab).
   - If two classes are stacked vertically in the same day row (parallel tracks like Lab Group D1 on top and Lab Group D2 or a lecture on the bottom), assign \`subRow: 0\` to the upper cell and \`subRow: 1\` to the lower cell.
   - Extract \`courseCode\` (e.g. "EEE 4331"), concise readable \`courseTitle\` (use the course legend below the timetable if present, shortened cleanly like "VLSI I", "Control I", "Adv. Comm Lab", "Power System", "Fab", "PPE" so it fits cleanly inside a timetable cell), optional \`sectionTag\` (like "(D1)", "(D2)", "(C1D)" only for lab subsections or split groups), \`room\` (e.g. "8A07", "4B03", without brackets), \`teacherShort\` (e.g. "MID", "Ritu, Soikat"), \`teacherFull\` (from the Course Teacher table below if available), and \`isLab\` (true for lab/sessional courses).
4. Extract header metadata:
   - \`institutionName\` (expand well-known abbreviations if clear, e.g. AUST -> AHSANULLAH UNIVERSITY OF SCIENCE AND TECHNOLOGY, or keep the full title shown)
   - \`departmentName\` (e.g. DEPARTMENT OF ELECTRICAL AND ELECTRONIC ENGINEERING)
   - \`semesterSubtitle\` (e.g. Year: 4, Semester: 1 (Section D))
   - \`cornerCode\` (short compact code like "4.1 D" derived from Year/Semester/Section)
   - \`cornerSub\` (e.g. "ALL")
5. Extract the \`courseLegend\` array from the Course No / Course Title / Credit Hour / Section / Course Teacher table if present.
6. Never invent classes that are not in the document. Empty slots must be omitted from the \`cells\` array.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '22mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/extract', async (req, res) => {
    try {
      const { dataBase64, mimeType, pageHint } = req.body ?? {};

      if (typeof dataBase64 !== 'string' || typeof mimeType !== 'string') {
        res.status(400).json({ error: 'Missing file payload or MIME type.' });
        return;
      }

      if (!ALLOWED_MIME_TYPES.has(mimeType)) {
        res.status(400).json({
          error: 'Unsupported file type. Please upload a PNG, JPEG, WebP, or PDF routine.',
        });
        return;
      }

      if (dataBase64.length === 0 || dataBase64.length > MAX_BASE64_LENGTH) {
        res.status(413).json({
          error: 'File payload exceeds the 15MB in-memory processing limit.',
        });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to enable automatic extraction.',
        });
        return;
      }

      const cleanBase64 = dataBase64.includes(',')
        ? dataBase64.split(',')[1]
        : dataBase64;

      const userPrompt =
        typeof pageHint === 'string' && pageHint.trim()
          ? `${EXTRACTION_PROMPT}\n\nFocus strictly on: ${pageHint.trim().slice(0, 120)}`
          : EXTRACTION_PROMPT;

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
              text: userPrompt,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              institutionName: { type: Type.STRING },
              departmentName: { type: Type.STRING },
              semesterSubtitle: { type: Type.STRING },
              cornerCode: { type: Type.STRING },
              cornerSub: { type: Type.STRING },
              days: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              timeSlots: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              cells: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    day: { type: Type.STRING },
                    startSlotIndex: { type: Type.INTEGER },
                    colSpan: { type: Type.INTEGER },
                    subRow: { type: Type.INTEGER },
                    courseCode: { type: Type.STRING },
                    courseTitle: { type: Type.STRING },
                    sectionTag: { type: Type.STRING },
                    room: { type: Type.STRING },
                    teacherShort: { type: Type.STRING },
                    teacherFull: { type: Type.STRING },
                    isLab: { type: Type.BOOLEAN },
                  },
                  required: [
                    'day',
                    'startSlotIndex',
                    'colSpan',
                    'courseCode',
                    'courseTitle',
                    'room',
                  ],
                },
              },
              courseLegend: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    courseCode: { type: Type.STRING },
                    courseTitle: { type: Type.STRING },
                    creditHour: { type: Type.STRING },
                    section: { type: Type.STRING },
                    teacherName: { type: Type.STRING },
                  },
                  required: ['courseCode', 'courseTitle', 'teacherName'],
                },
              },
            },
            required: ['days', 'timeSlots', 'cells'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Could not extract a schedule from this document. Try selecting a clearer page or higher-resolution image.',
        });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ schedule: parsed });
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Unexpected extraction error';
      console.error('Schedule extraction failed:', message);

      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error: 'Gemini API key was rejected. Please verify your key in Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Extraction rate limit reached. Please retry in a moment.',
        });
        return;
      }

      res.status(500).json({
        error: 'Failed to analyze the uploaded routine. Please try again with a clear routine image or single PDF page.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RoutineCraft server running on http://localhost:${PORT}`);
  });
}

startServer();
