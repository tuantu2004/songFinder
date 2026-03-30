import express from "express";
import cors from "cors";
import multer from "multer";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { execSync } from "child_process";
import Groq from "groq-sdk";

dotenv.config();

const app  = express();
const PORT = 3000;

const uploadDir = path.resolve("uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

app.use(cors());
app.use(express.json());

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

/* ─────────────────────────────────────────────────────────────
   FILTERING LAYER
───────────────────────────────────────────────────────────── */

const isHallucination = (text) => {
  if (!text || text.length < 3) return true;
  const weird = (text.match(/[\u4e00-\u9fff\u3040-\u30ff\u0400-\u04ff\uac00-\ud7af]/g) || []).length;
  if (weird / text.length > 0.08) return true;
  const words = text.toLowerCase().split(/\s+/);
  if (words.length > 8 && new Set(words).size / words.length < 0.35) return true;
  const half = Math.floor(words.length / 2);
  if (words.length >= 6 && words.slice(0, half).join(" ") === words.slice(half).join(" ")) return true;
  return false;
};

const PROMPT_FINGERPRINTS = [
  "lời bài hát tiếng việt",
  "có dấu đầy đủ",
  "chỉ nhận diện tiếng việt",
  "ghi lại từng từ",
  "âm thanh giọng hát người việt",
  "transcribe only",
  "write down each word",
  "song lyrics in english",
  "human voice singing",
  "these are english song lyrics",
];

const isPromptLeak = (text) => {
  const lower = text.toLowerCase();
  return PROMPT_FINGERPRINTS.some(fp => lower.includes(fp));
};

const SPAM_PATTERNS = [
  /subscribe/gi,
  /đăng\s*ký/gi,
  /like\s*(và|and|&)\s*share/gi,
  /nhấn\s*chuông/gi,
  /bấm\s*chuông/gi,
  /ấn\s*chuông/gi,
  /theo\s*dõi\s*kênh/gi,
  /không\s*bỏ\s*lỡ/gi,
  /video\s*hấp\s*dẫn/gi,
  /la\s*la\s*school/gi,
  /ghiền\s*mì\s*gõ/gi,
  /xin\s*chào/gi,
  /cảm\s*ơn/gi,
  /thank\s*you\s*for\s*watching/gi,
  /smash\s*(the\s*)?like/gi,
  /leave\s*a\s*comment/gi,
  /hãy\s+cho\s+kênh/gi,
  /để\s+không\s+bỏ\s+lỡ/gi,
  /các\s+bạn\s+ơi/gi,
];

const CONVERSATION_PATTERNS = [
  /hãy\s+cho\s+kênh/i,
  /để\s+không\s+bỏ\s+lỡ/i,
  /mọi\s+người\s+ơi/i,
];

const stripSpam = (text) => {
  let result = text;
  SPAM_PATTERNS.forEach(p => { result = result.replace(p, ""); });
  return result.replace(/\s+/g, " ").trim();
};

const isSpam = (text) => {
  if (!text) return true;
  return stripSpam(text).length < 5;
};

const isConversational = (text) => {
  return CONVERSATION_PATTERNS.some(r => r.test(text));
};

const cleanText = (text) => {
  return stripSpam(text)
    .replace(/^[,. ]+|[,. ]+$/g, "")
    .trim();
};

/* ─────────────────────────────────────────────────────────────
   DEEZER HELPERS
───────────────────────────────────────────────────────────── */

const mapTrack = (t) => ({
  title:      t.title,
  artist:     t.artist?.name        || "",
  previewUrl: t.preview             || "",
  albumArt:   t.album?.cover_medium || "",
});

async function deezerSearch(q, limit = 5) {
  const url  = `https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=${limit}&order=RANKING`;
  const data = await fetch(url).then(r => r.json());
  return (data.data || []).map(mapTrack);
}

async function deezerSearchByLyrics(lyrics, limit = 5) {
  const q    = `lyrics:"${lyrics.slice(0, 60)}"`;
  const url  = `https://api.deezer.com/search?q=${encodeURIComponent(q)}&limit=${limit}&order=RANKING`;
  const data = await fetch(url).then(r => r.json());
  return (data.data || []).map(mapTrack);
}

function dedup(results) {
  const seen = new Set();
  return results.filter(r => {
    const key = `${r.title}|${r.artist}`.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// ✅ Trích xuất cụm từ độc đáo từ nhiều vị trí trong lyrics
function extractPhrases(words) {
  const len = words.length;
  const phrases = new Set();

  // Đầu, giữa, cuối và 30%/60% vị trí
  const positions = [0, Math.floor(len * 0.3), Math.floor(len * 0.5), Math.floor(len * 0.6)];
  for (const pos of positions) {
    const phrase = words.slice(pos, pos + 6).join(" ");
    if (phrase.length > 4) phrases.add(phrase);
  }

  // Cụm từ chỉ gồm từ dài > 3 ký tự (từ độc đáo hơn)
  const longWords = words.filter(w => w.length > 3).slice(0, 6).join(" ");
  if (longWords.length > 4) phrases.add(longWords);

  // Cụm 5 từ đầu
  const short = words.slice(0, 5).join(" ");
  if (short.length > 4) phrases.add(short);

  return [...phrases];
}

/* ─────────────────────────────────────────────────────────────
   MULTER
───────────────────────────────────────────────────────────── */

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => {
      cb(null, `rec_${Date.now()}${path.extname(file.originalname) || ".webm"}`);
    },
  }),
});

/* ─────────────────────────────────────────────────────────────
   POST /stt — audio → text
───────────────────────────────────────────────────────────── */

app.post("/stt", upload.single("audio"), async (req, res) => {
  let originalPath = null;
  let whisperPath  = null;

  try {
    if (!req.file) return res.status(400).json({ error: "Không nhận được file." });

    const fileNameNoExt = path.parse(req.file.filename).name;
    originalPath        = req.file.path;
    whisperPath         = path.join(uploadDir, `w_${fileNameNoExt}.wav`);

    const language = (req.body.locale || "vi-VN").split("-")[0].toLowerCase();
    console.log(`\n[STT] lang=${language}`);

    try {
      execSync(
        `ffmpeg -y -i "${originalPath}" ` +
        `-af "afftdn=nf=-20:nt=w,highpass=f=80,loudnorm=I=-14:TP=-1:LRA=11,` +
        `silenceremove=start_periods=1:start_duration=0.1:start_threshold=-35dB:detection=peak" ` +
        `-ar 16000 -ac 1 -c:a pcm_s16le "${whisperPath}"`,
        { stdio: "ignore" }
      );
      if (fs.statSync(whisperPath).size < 1000) throw new Error("too small");
    } catch {
      execSync(
        `ffmpeg -y -i "${originalPath}" -ar 16000 -ac 1 -c:a pcm_s16le "${whisperPath}"`,
        { stdio: "ignore" }
      );
    }

    const PROMPTS = {
      vi: [
        "Lời bài hát tiếng Việt. Có dấu đầy đủ.",
        "Đây là lời bài hát tiếng Việt. Chỉ nhận diện tiếng Việt có dấu.",
        "Âm thanh giọng hát người Việt. Ghi lại từng từ nghe được.",
      ],
      en: [
        "Song lyrics in English.",
        "These are English song lyrics. Transcribe only English words.",
        "Human voice singing. Write down each word you hear clearly.",
      ],
    };
    const prompts = PROMPTS[language] || PROMPTS.en;
    let text = "";

    for (const [i, [model, temperature, prompt]] of [
      ["whisper-large-v3-turbo", 0.0, prompts[0]],
      ["whisper-large-v3-turbo", 0.2, prompts[1]],
      ["whisper-large-v3",       0.0, prompts[2]],
    ].entries()) {
      if (!isHallucination(text)) break;

      const tr = await groq.audio.transcriptions.create({
        file: fs.createReadStream(whisperPath),
        model, language, temperature, prompt,
        response_format: "verbose_json",
      });

      const candidate = (tr.text || "").trim();
      const segs      = tr.segments || [];
      const avg       = segs.length
        ? segs.reduce((s, g) => s + (g.avg_logprob || 0), 0) / segs.length
        : -1;

      console.log(`  Lần ${i+1} (${model}, T=${temperature}): "${candidate.slice(0, 60)}..." | logprob=${avg.toFixed(2)}`);
      if (avg > -1.1) text = candidate;
    }

    if (!text || isPromptLeak(text) || isSpam(text) || isHallucination(text) || isConversational(text)) {
      console.log(`  [FILTERED] → trả về rỗng`);
      return res.json({ text: "" });
    }

    text = cleanText(text);
    if (text.length < 4) {
      console.log(`  [SHORT] → trả về rỗng`);
      return res.json({ text: "" });
    }

    console.log(`  [OK] "${text.slice(0, 80)}..."\n`);
    res.json({ text });

  } catch (err) {
    console.error("[STT] Error:", err.message);
    res.status(500).json({ error: err.message });
  } finally {
    [originalPath, whisperPath].forEach(p => {
      if (p && fs.existsSync(p)) try { fs.unlinkSync(p); } catch {}
    });
  }
});

/* ─────────────────────────────────────────────────────────────
   POST /identify — lyrics → bài hát (FR-05 fuzzy search)
───────────────────────────────────────────────────────────── */

app.post("/identify", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || text.trim().length < 2)
      return res.status(400).json({ error: "Text quá ngắn." });

    if (isSpam(text) || isPromptLeak(text)) {
      console.log(`[Identify] Spam/PromptLeak → từ chối`);
      return res.status(400).json({ error: "Nội dung không hợp lệ." });
    }

    let results    = [];
    let identified = null;
    const words    = text.trim().split(/\s+/);

    // ── Bước 1A: Deezer lyrics search — nhiều vị trí ────────
    const phrases = extractPhrases(words);
    console.log(`[Identify] Thử ${phrases.length} cụm từ...`);

    for (const phrase of phrases) {
      const hit = await deezerSearchByLyrics(phrase);
      if (hit.length > 0) {
        results = hit;
        console.log(`[Identify] 1A lyrics: "${phrase}" → ${hit.length}`);
        break;
      }
    }

    // ── Bước 1B: Deezer general search ──────────────────────
    if (results.length < 2) {
      const generalPhrases = [
        words.slice(0, 6).join(" "),
        words.slice(0, 4).join(" "),
        words.filter(w => w.length > 3).slice(0, 5).join(" "),
      ].filter(p => p.length > 3);

      for (const phrase of generalPhrases) {
        const hit = await deezerSearch(phrase);
        if (hit.length > 0) {
          results = [...results, ...hit];
          console.log(`[Identify] 1B general: "${phrase}" → ${hit.length}`);
          break;
        }
      }
    }

    // ── Bước 2: LLaMA — nhận diện thông minh ────────────────
    if (results.length < 2) {
      console.log("[Identify] Thử LLaMA...");
      try {
        const chat = await groq.chat.completions.create({
          model:       "llama-3.3-70b-versatile",
          temperature: 0,
          max_tokens:  150,
          messages: [
            {
              role: "system",
              content:
`You are a music expert specializing in Vietnamese and English songs.
The lyrics may contain speech recognition errors (wrong tones, mishearing).

IMPORTANT: Focus on the MOST DISTINCTIVE phrases, not common words.
Examples of distinctive phrases:
- "ngoại lệ" → "Xin Một Lần Ngoại Lệ"
- "chẳng lẽ không thể ngoài lệ" → very specific phrase
- Unique emotional phrases that identify ONE specific song

Reply ONLY valid JSON:
{"title":"song title","artist":"artist name","query":"title + artist for Deezer","confidence":"high|medium|low"}

Rules:
- Match the MOST distinctive phrase, not common/generic phrases
- If you see a very specific phrase, prioritize it over common ones
- Set confidence "high" only if very sure
- Never confuse songs with similar themes or genres`,
            },
            {
              role: "user",
              content: `Lyrics (may have errors): "${text}"\n\nIdentify the SPECIFIC song these lyrics are from.`,
            },
          ],
        });

        const raw    = chat.choices[0]?.message?.content?.trim() || "{}";
        const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
        identified   = parsed;
        console.log(`[Identify] LLaMA:`, parsed);

        if (parsed.title && parsed.artist)
          results = [...results, ...await deezerSearch(`${parsed.title} ${parsed.artist}`)];

        if (results.length < 2 && parsed.query)
          results = [...results, ...await deezerSearch(parsed.query)];

        if (results.length < 3 && parsed.title && parsed.confidence === "high")
          results = [...results, ...await deezerSearch(parsed.title, 8)];

      } catch (e) {
        console.warn("[Identify] LLaMA lỗi:", e.message);
      }
    }

    // ── Bước 3: Fuzzy — từ dài > 3 ký tự ───────────────────
    if (results.length < 2) {
      const keywords = words
        .filter(w => w.length > 3)
        .filter(w => !/^\d+$/.test(w))
        .slice(0, 5)
        .join(" ");

      if (keywords.length > 3) {
        const hit = await deezerSearch(keywords);
        results = [...results, ...hit];
        console.log(`[Identify] 3 fuzzy: "${keywords}" → ${hit.length}`);
      }
    }

    // ── Bước 4: Last resort ──────────────────────────────────
    if (results.length < 2) {
      results = [...results, ...await deezerSearch(text.slice(0, 80))];
      console.log(`[Identify] 4 last resort`);
    }

    results = dedup(results);
    console.log(`[Identify] Tổng: ${results.length} kết quả\n`);
    res.json({ results, identified });

  } catch (err) {
    console.error("[Identify] Error:", err.message);
    try {
      const results = await deezerSearch(req.body.text?.slice(0, 80) || "");
      res.json({ results: dedup(results), identified: null });
    } catch {
      res.status(500).json({ error: err.message });
    }
  }
});

/* ─────────────────────────────────────────────────────────────
   START
───────────────────────────────────────────────────────────── */

app.listen(PORT, "0.0.0.0", () => {
  console.log(`✅ Server ready — http://localhost:${PORT}`);
  console.log(`   POST /stt      — audio → transcript`);
  console.log(`   POST /identify — lyrics → bài hát (FR-05 fuzzy)`);
});