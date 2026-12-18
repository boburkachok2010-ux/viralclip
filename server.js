/**
 * ViralClip backend
 * - Static site + PWA
 * - POST /api/transcribe → Whisper
 * - POST /api/advise    → GPT vision tips
 * - Rate limits by IP
 */

require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const OpenAI = require('openai');
const studioService = require('./studio-service');
const {createBilling}=require('./paddle-billing');

const REELS_PROMPT_RU = (() => {
  try {
    return fs.readFileSync(path.join(__dirname, 'prompts', 'reels_intelligence_ru.txt'), 'utf8');
  } catch (e) {
    return 'You are a genre-aware Reels analyst. JSON only.';
  }
})();
const REELS_PROMPT_EN = (() => {
  try {
    return fs.readFileSync(path.join(__dirname, 'prompts', 'reels_intelligence_en.txt'), 'utf8');
  } catch (e) {
    return 'You are a genre-aware Reels analyst. JSON only.';
  }
})();

const SCRIPTWRITER_PROMPT = (() => {
  try {
    return fs.readFileSync(path.join(__dirname, 'prompts', 'scriptwriter.txt'), 'utf8');
  } catch (e) {
    return 'You are a Reels scriptwriter. Return JSON only with ideas or full scripts.';
  }
})();
const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000;
// strip quotes/spaces — common .env mistake
const OPENAI_API_KEY = String(process.env.OPENAI_API_KEY || '')
  .trim()
  .replace(/^["']|["']$/g, '');
const CORS_ORIGIN = process.env.CORS_ORIGIN || true;

const LIMIT_TRANSCRIBE_PER_HOUR = Number(process.env.LIMIT_TRANSCRIBE_PER_HOUR || 20);
const LIMIT_ANALYZE_PER_HOUR = Number(process.env.LIMIT_ANALYZE_PER_HOUR || 20);
const LIMIT_ANALYZE_PER_DAY = Number(process.env.LIMIT_ANALYZE_PER_DAY || 60);

const COINS_PER_ANALYSIS = 10;
/** Free tries per registered user (non-admin) */
const FREE_VIDEO_LIMIT = 2;
const FREE_ACCOUNT_LIMIT = 0; // Studio-only, billed in coins
const FREE_SCRIPT_LIMIT = 0; // Pro/Studio-only, billed in coins
const SIGNUP_BONUS_COINS = 10;

const app = express();

// Behind Render/Cloudflare proxy — correct client IPs for rate limits
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  // HSTS: only HTTPS for 2 years (browsers ignore on plain http localhost)
  res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  // CSP: tight enough for grade boost; allows current inline UI + Google sign-in
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com https://apis.google.com https://www.gstatic.com https://cdnjs.cloudflare.com https://cdn.paddle.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: data:",
    "connect-src 'self' https://accounts.google.com https://oauth2.googleapis.com https://www.googleapis.com https://cdnjs.cloudflare.com https://*.paddle.com https://*.paddle.net",
    "frame-src 'self' https://accounts.google.com https://*.paddle.com https://*.paddle.net",
    "font-src 'self' data: https://fonts.gstatic.com https://fonts.googleapis.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://*.paddle.com",
    "frame-ancestors 'self'",
    "upgrade-insecure-requests"
  ].join('; ');
  res.setHeader('Content-Security-Policy', csp);
  next();
});

// CORS: if CORS_ORIGIN is set to a URL, lock to it; true = reflect request origin in dev
const corsOrigin = CORS_ORIGIN === true || CORS_ORIGIN === 'true'
  ? true
  : String(CORS_ORIGIN || '').split(',').map((x) => x.trim()).filter(Boolean);
app.use(cors({
  origin: corsOrigin.length ? corsOrigin : true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Auth-Token'],
  maxAge: 86400
}));
// Raw body must reach Paddle webhook before JSON parsing.
app.post('/api/billing/paddle/webhook', express.raw({type:'application/json',limit:'1mb'}), (req,res)=>paddle.webhook(req,res));
app.use(express.json({ limit: '30mb' }));

const buckets = new Map();

function clientIp(req) {
  const xf = req.headers['x-forwarded-for'];
  if (typeof xf === 'string' && xf.length) return xf.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function takeToken(ip, key, limit, windowMs) {
  const now = Date.now();
  const id = ip + '|' + key;
  let b = buckets.get(id);
  if (!b || now - b.start >= windowMs) {
    b = { start: now, count: 0 };
    buckets.set(id, b);
  }
  b.count += 1;
  const left = Math.max(0, limit - b.count);
  const ok = b.count <= limit;
  return {
    ok,
    left,
    limit,
    retryAfterSec: ok ? 0 : Math.ceil((b.start + windowMs - now) / 1000)
  };
}

function rateLimit(key, limit, windowMs) {
  return (req, res, next) => {
    const r = takeToken(clientIp(req), key, limit, windowMs);
    res.setHeader('X-RateLimit-Limit', String(r.limit));
    res.setHeader('X-RateLimit-Remaining', String(r.left));
    if (!r.ok) {
      return res.status(429).json({
        error: 'Too many requests. Try again later.',
        error_ru: 'Слишком много запросов. Попробуйте позже.',
        retryAfterSec: r.retryAfterSec,
        limit: r.limit
      });
    }
    next();
  };
}

const publicDir = path.join(__dirname, 'public');
app.use(
  express.static(publicDir, {
    setHeaders(res, filePath) {
      if (filePath.endsWith('sw.js')) {
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Service-Worker-Allowed', '/');
      }
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache');
      }
    }
  })
);

function looksLikeMedia(buf, originalname) {
  if (!buf || buf.length < 12) return false;
  const hex = buf.slice(0, 12).toString('hex');
  // mp4/mov: ....ftyp ; webm: 1a45dfa3 ; ogg: OggS ; mp3: ID3 or fffb ; wav: RIFF
  if (buf.slice(4, 8).toString('ascii') === 'ftyp') return true;
  if (hex.startsWith('1a45dfa3')) return true;
  if (buf.slice(0, 4).toString('ascii') === 'OggS') return true;
  if (buf.slice(0, 3).toString('ascii') === 'ID3') return true;
  if (hex.startsWith('fff') || hex.startsWith('ffe')) return true;
  if (buf.slice(0, 4).toString('ascii') === 'RIFF') return true;
  const ext = String(originalname || '').toLowerCase();
  if (/\.(mp4|mov|webm|mp3|wav|m4a|aac)$/.test(ext) && buf.length > 1024) return true;
  return false;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ok =
      /audio\//.test(file.mimetype) ||
      /video\//.test(file.mimetype) ||
      file.mimetype === 'application/octet-stream';
    cb(ok ? null : new Error('Only audio/video uploads allowed'), ok);
  }
});

function requireMediaBuffer(req, res) {
  if (!req.file || !req.file.buffer) {
    res.status(400).json({ error: 'file required' });
    return false;
  }
  if (!looksLikeMedia(req.file.buffer, req.file.originalname)) {
    res.status(400).json({ error: 'File content is not a recognized audio/video format', error_ru: 'Файл не похож на аудио/видео' });
    return false;
  }
  return true;
}

function hasKey() {
  return OPENAI_API_KEY.startsWith('sk-') && OPENAI_API_KEY.length > 20;
}

function client() {
  return new OpenAI({ apiKey: OPENAI_API_KEY });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'viralclip',
    whisper: hasKey() ? 'openai' : 'unavailable',
    advice: hasKey() ? 'openai-vision' : 'unavailable',
    limits: {
      transcribePerHour: LIMIT_TRANSCRIBE_PER_HOUR,
      analyzePerHour: LIMIT_ANALYZE_PER_HOUR,
      analyzePerDay: LIMIT_ANALYZE_PER_DAY
    }
  });
});

app.post(
  '/api/transcribe',
  rateLimit('transcribe_h', LIMIT_TRANSCRIBE_PER_HOUR, 60 * 60 * 1000),
  upload.single('file'),
  async (req, res) => {
    try {
      if (!hasKey()) {
        return res.status(503).json({
          error: 'OPENAI_API_KEY missing. Put sk-... into .env and restart npm start'
        });
      }
      if (!req.file?.buffer?.length) {
        return res.status(400).json({ error: 'No file uploaded (field: file)' });
      }

      const language = (req.body && req.body.language) || 'ru';
      const openai = client();
      const ext = guessExt(req.file.mimetype, req.file.originalname);
      const filename = `clip.${ext}`;

      console.log(
        '[transcribe]',
        clientIp(req),
        'bytes=',
        req.file.buffer.length,
        'lang=',
        language
      );

      let result;
      try {
        const file = await OpenAI.toFile(req.file.buffer, filename);
        result = await openai.audio.transcriptions.create({
          file,
          model: 'whisper-1',
          response_format: 'verbose_json',
          language: language === 'auto' ? undefined : language
        });
      } catch (e1) {
        console.warn('[transcribe] retry:', e1.message);
        const file2 = await OpenAI.toFile(req.file.buffer, filename);
        result = await openai.audio.transcriptions.create({
          file: file2,
          model: 'whisper-1',
          response_format: 'verbose_json'
        });
      }

      const segments = (result.segments || [])
        .map((s) => ({
          start: s.start,
          end: s.end,
          text: (s.text || '').trim()
        }))
        .filter((s) => s.text);

      res.json({
        text: (result.text || '').trim(),
        segments,
        language: result.language || language || null,
        engine: 'openai-whisper-1'
      });
    } catch (err) {
      const msg = err?.message || String(err);
      console.error('[transcribe] error:', msg);
      res.status(err?.status || 500).json({ error: msg });
    }
  }
);

app.post(
  '/api/advise',
  rateLimit('analyze_h', LIMIT_ANALYZE_PER_HOUR, 60 * 60 * 1000),
  rateLimit('analyze_d', LIMIT_ANALYZE_PER_DAY, 24 * 60 * 60 * 1000),
  lockedFeature(async (req, res) => {
    try {
      if (!hasKey()) {
        return res.status(503).json({
          error: 'OPENAI_API_KEY missing. Put sk-... into .env and restart npm start'
        });
      }

      const body = req.body || {};
      const language = body.language === 'en' ? 'en' : (body.language === 'uz' ? 'uz' : 'ru');
      const duration = Number(body.duration) || 0;
      const frames = Array.isArray(body.frames) ? body.frames.slice(0, 12) : [];
      const metrics = body.metrics || {};
      const motion = body.motion || {};
      const audio = body.audio || {};
      const transcript = body.transcript || {};

      const paidUser = authUser(req);
      const gate = gatePaidFeature(paidUser, 'video');
      if (!gate.ok) {
        return res.status(gate.code === 'AUTH' ? 401 : 402).json({
          error: gate.error,
          error_ru: gate.error_ru,
          code: gate.code || 'COINS',
          need: gate.need,
          have: gate.have,
          freeLeft: gate.freeLeft
        });
      }
      const freeMode = false; // quotas + coins; admins unlimited via gate
      const chargeVia = gate.via;

      if (!frames.length) {
        return res.status(400).json({ error: 'frames[] required' });
      }

      console.log('[analyze]', clientIp(req), 'frames=', frames.length, 'dur=', duration);

      // ----- v3 DATA CONTRACT -----
      const segsIn = Array.isArray(transcript.segments) ? transcript.segments : [];
      let transcriptArr = segsIn
        .map((seg) => ({
          start: Number(seg.start) || 0,
          end: Number(seg.end != null ? seg.end : seg.start) || 0,
          text: String(seg.text || '').trim()
        }))
        .filter((seg) => seg.text && !/^(речи нет|no speech|\[silence\]|\[music\])$/i.test(seg.text));
      const fullText = String(transcript.text || '').trim();
      if (!transcriptArr.length && fullText.length > 8 && !/^(речи нет|no speech)$/i.test(fullText)) {
        transcriptArr = [{ start: 0, end: Math.min(duration || 8, 8), text: fullText.slice(0, 800) }];
      }
      const speechOk = transcriptArr.length > 0;
      // Soft fail: still allow AI with visual-only note (don't hard-block product)
      if (!speechOk) {
        console.warn('[analyze] weak/no transcript — continuing visual-grounded mode');
        transcriptArr = [{ start: 0, end: Math.min(duration || 3, 3), text: '[no reliable transcript]' }];
      }
      if (!duration || duration <= 0) {
        return res.status(400).json({ error: 'no_duration', message: 'Duration missing.', error_ru: 'Нет длительности видео.' });
      }
      if (frames.length < 3) {
        return res.status(400).json({ error: 'no_frames', message: 'Not enough frames.', error_ru: 'Мало кадров для анализа.' });
      }
      const cutsArr = Array.isArray(motion.cuts)
        ? motion.cuts.slice(0, 30).map((t) => ({ time: Number(t) || 0, type: 'cut' }))
        : [];
      const silence = Number(audio.silenceRatio || 0);
      const meanRms = Number(audio.meanRms || 0);
      const contract = {
        meta: {
          video_id: 'upload',
          duration_sec: duration,
          language,
          niche: String(body.niche || 'unknown'),
          goal: String(body.goal || 'views'),
          output_language: language
        },
        transcript: transcriptArr.slice(0, 40),
        frames: frames.map((f, i) => ({
          time: typeof f.t === 'number' ? f.t : i,
          visual: 'see attached image #' + (i + 1),
          on_screen_text: null,
          face_visible: null,
          motion_level: 'unknown'
        })),
        audio: {
          speech_detected: speechOk,
          speech_clarity: meanRms > 0.02 ? 'clear' : (meanRms > 0.008 ? 'muffled' : 'no_speech'),
          music_volume: silence > 0.35 ? 'low' : 'medium',
          long_pauses_sec: silence > 0.4 ? [Number((duration * 0.2).toFixed(1))] : [],
          background_noise: silence > 0.5 ? 'low' : 'high'
        },
        cuts: cutsArr
      };


      const metricsBlock = [
        `DURATION: ${duration.toFixed(1)}s`,
        `CLIENT_PRE_SCORES (optional hints, NOT final): hook=${metrics.hook}, pacing=${metrics.pacing}, captions=${metrics.captions}, audio=${metrics.audio}, cta=${metrics.cta}, thumb=${metrics.thumb}`,
        `MOTION: mean=${Number(motion.meanMotion || 0).toFixed(3)}, hook=${Number(motion.hookMotion || 0).toFixed(3)}, cuts/s=${Number(motion.cutsPerSec || 0).toFixed(2)}, cuts=${JSON.stringify((motion.cuts || []).slice(0, 15))}`,
        `AUDIO_DATA: silence=${Number(audio.silenceRatio || 0).toFixed(2)}, meanRms=${Number(audio.meanRms || 0).toFixed(3)}, hookRms=${Number(audio.hookRms || 0).toFixed(3)}`,
        `TRANSCRIPT_WITH_TIMESTAMPS (ONLY source of spoken words): ${(transcript.text || '').slice(0, 1200)}`,
        `TRANSCRIPT_SEGMENTS: ${JSON.stringify((transcript.segments || []).slice(0, 20))}`,
        `FRAMES: image frames follow in this message — describe ONLY what is visible there.`
      ].join('\n');

      const systemRu = REELS_PROMPT_RU;
      const systemEn = REELS_PROMPT_EN;

      const hardRu = `JSON схема: summary, scores 0-100 (audio может быть null), overall 0-100, top3, strengths, retention_risks (2-3), hook_variants (ровно 3 если hook<90), cards (5-8).
Каждая карточка: why_it_matters, fix_steps (2-4), example (обяз. для hook/cta/captions/clarity), capcut_path, effort_min.
Без английских заголовков. Без +X% роста. Конкретика CapCut.`;

      const hardEn = `JSON: summary, scores 0-100 (audio nullable), overall, top3, strengths, retention_risks (2-3), hook_variants (3 if hook<90), cards (5-8) with why_it_matters, fix_steps[2-4], example, capcut_path, effort_min. No fluff.`;

      const content = [
        {
          type: 'text',
          text:
            (language === 'en' ? hardEn : hardRu) +
            '\n\nINPUT_CONTRACT_JSON:\n' + JSON.stringify(contract) +
            '\nCTA window starts at ' + (duration * 0.8).toFixed(1) + 's.\n' +
            (language === 'uz' ? '\n\nJAVOB TILI: faqat lotin yozuvidagi tabiiy o\'zbekcha. Barcha foydalanuvchiga ko\'rinadigan qiymatlarni tarjima qiling; JSON kalitlari va enum kodlarini saqlang. Ruscha yozmang.\n' : '') +
            '\n\n' +
            metricsBlock +
            '\n\nFrames (look at each image):'
        }
      ];

      frames.forEach((f, i) => {
        const t = typeof f.t === 'number' ? f.t : i;
        let url = f.dataUrl || f.url || '';
        if (!url) return;
        if (!String(url).startsWith('data:')) url = 'data:image/jpeg;base64,' + url;
        content.push({ type: 'text', text: `\n#${i + 1} t=${Number(t).toFixed(2)}s` });
        content.push({ type: 'image_url', image_url: { url, detail: 'low' } });
      });

      const openai = client();
      const sysContent = language === 'en'
        ? systemEn
        : (systemRu + (language === 'uz' ? '\n\nCRITICAL: All user-facing text values must be fluent Latin-script Uzbek (o\'zbek tili); preserve JSON schema keys, enum codes, timestamps and genuine quotes. Do not use Russian filler.' : ''));
      if (!sysContent || sysContent.length < 200) {
        console.warn('[analyze] system prompt short — check prompts/ folder on server');
      }
      let completion;
      let lastErr = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          completion = await openai.chat.completions.create({
            model: process.env.OPENAI_VISION_MODEL || 'gpt-4o-mini',
            temperature: 0.3,
            max_tokens: 3200,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: sysContent },
              { role: 'user', content }
            ]
          });
          lastErr = null;
          break;
        } catch (e) {
          lastErr = e;
          console.warn('[analyze] openai attempt', attempt + 1, e.message);
          if (attempt === 0) await new Promise((r) => setTimeout(r, 800));
        }
      }
      if (lastErr || !completion) {
        throw lastErr || new Error('OpenAI empty response');
      }

      const raw = completion.choices?.[0]?.message?.content || '{}';
      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch {
        // try extract JSON object
        const m = String(raw).match(/\{[\s\S]*\}/);
        try {
          parsed = m ? JSON.parse(m[0]) : { overall_comment: raw, tips: [] };
        } catch {
          parsed = { overall_comment: raw, tips: [] };
        }
      }

      if (parsed && parsed.error) {
        return res.status(422).json({
          error: parsed.error,
          message: parsed.message || parsed.error,
          error_ru: parsed.message || parsed.error
        });
      }

      // ----- Normalize v4 schema -----
      function parseTimeSec(t) {
        if (typeof t === 'number' && Number.isFinite(t)) return t;
        const str = String(t || '0');
        const m = str.match(/(\d+):(\d+(?:\.\d+)?)/);
        if (m) return Number(m[1]) * 60 + Number(m[2]);
        const n = Number(str);
        return Number.isFinite(n) ? n : 0;
      }
      function formatClock(sec) {
        sec = Math.max(0, Math.round(Number(sec) || 0));
        const mm = Math.floor(sec / 60);
        const ss = sec % 60;
        return mm + ':' + String(ss).padStart(2, '0');
      }

      // Critic pass (second call) — strip weak/contradictory cards
      try {
        const openai2 = client();
        const critic = await openai2.chat.completions.create({
          model: process.env.OPENAI_VISION_MODEL || 'gpt-4o-mini',
          temperature: 0.1,
          max_tokens: 2500,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: 'You are a strict QA editor for short-form video audits. Input: draft JSON audit + brief timeline facts. Remove or rewrite cards that: (1) ignore a fix already present within ±5s, (2) duplicate another card, (3) use wrong category for timestamp (hook only first 5s), (4) fail CapCut 1-5min concreteness test, (5) invent content. Keep max 7 cards. Preserve schema exactly. Output language same as draft. Return full corrected JSON only.'
            },
            {
              role: 'user',
              content:
                'DURATION_SEC: ' + duration + '\nTRANSCRIPT: ' + JSON.stringify(transcriptArr.slice(0, 30)) +
                '\nCUTS: ' + JSON.stringify((Array.isArray(motion.cuts) ? motion.cuts : []).slice(0, 20)) +
                '\nDRAFT_JSON:\n' + JSON.stringify(parsed)
            }
          ]
        });
        const raw2 = critic.choices?.[0]?.message?.content || '';
        if (raw2) {
          try {
            const p2 = JSON.parse(raw2);
            if (p2 && (Array.isArray(p2.cards) || Array.isArray(p2.tips))) parsed = p2;
          } catch (_) {}
        }
      } catch (critErr) {
        console.warn('[analyze] critic pass skipped:', critErr.message);
      }

      // Build cards from new schema or legacy
      let cards = Array.isArray(parsed.cards) ? parsed.cards.slice() : [];
      if (!cards.length && Array.isArray(parsed.top_3_fixes)) {
        cards = parsed.top_3_fixes.map((f, i) => ({
          id: 'c' + (i + 1),
          time_start: f.timestamp || formatClock(f.t || 0),
          time_end: f.timestamp || formatClock(f.t || 0),
          category: f.severity || 'retention',
          severity: i < 3 ? 'critical' : 'important',
          title: String(f.problem || f.title || 'Правка').slice(0, 80),
          problem: String(f.why_it_kills_views || f.problem || '').slice(0, 220),
          why_it_matters: String(f.why_it_kills_views || '').slice(0, 160),
          fix_steps: [f.fix_action, f.rewrite_spoken, f.rewrite_on_screen].filter(Boolean).slice(0, 4),
          example: f.rewrite_exact || f.rewrite_spoken || '',
          capcut_path: '',
          impact: 'удержание',
          effort_min: 3,
          confidence: 'medium'
        }));
      }
      if (!cards.length && Array.isArray(parsed.tips)) {
        cards = parsed.tips.map((t, i) => ({
          id: 'c' + (i + 1),
          time_start: formatClock(t.t || 0),
          time_end: formatClock(t.t || 0),
          category: t.severity || t.key || 'retention',
          severity: t.priority === 'high' ? 'critical' : (t.priority === 'low' ? 'polish' : 'important'),
          title: String(t.title || 'Правка').slice(0, 80),
          problem: String(t.advice || '').slice(0, 220),
          why_it_matters: '',
          fix_steps: [String(t.advice || '').slice(0, 200)],
          example: '',
          capcut_path: '',
          impact: '',
          effort_min: 3,
          confidence: 'medium'
        }));
      }

      const hasAudioMetrics = !!(audio && (
        audio.peak != null || audio.rms != null || audio.speech_clarity ||
        audio.music_volume != null || audio.levels || audio.ebur128
      ));

      cards = cards.filter((c) => {
        if (String(c.confidence || 'medium') === 'low') return false;
        const cat = String(c.category || '');
        if (!hasAudioMetrics && (cat === 'audio' || /шум|громкост|эхо|music|noise|volume|echo/i.test(String(c.title||'')+String(c.problem||'')))) {
          return false;
        }
        return true;
      });

      const sevOrder = { critical: 0, important: 1, polish: 2 };
      cards.sort((a, b) => (sevOrder[a.severity] ?? 1) - (sevOrder[b.severity] ?? 1));
      cards = cards.slice(0, 8).map((c, i) => {
        const id = c.id || ('c' + (i + 1));
        const t0 = parseTimeSec(c.time_start);
        let steps = (Array.isArray(c.fix_steps) ? c.fix_steps : [c.fix_steps]).filter(Boolean).map((x) => String(x).slice(0, 200));
        if (steps.length < 2 && c.problem) {
          steps = steps.concat([
            'Открой таймлайн на ' + formatClock(t0) + ' и внеси правку по сути проблемы.',
            'Проверь результат на превью 3 секунды до и после точки.'
          ]).slice(0, 4);
        }
        steps = steps.slice(0, 4);
        while (steps.length < 2) steps.push('Уточни правку на таймкоде ' + formatClock(t0) + ' в CapCut.');
        const cat = String(c.category || 'retention').slice(0, 24);
        let example = String(c.example || '').slice(0, 280);
        if (!example && ['hook', 'cta', 'captions', 'clarity'].includes(cat)) {
          example = String(c.problem || '').slice(0, 160);
        }
        return {
          id: String(id),
          time_start: String(c.time_start || formatClock(t0)),
          time_end: String(c.time_end || c.time_start || formatClock(t0)),
          t: t0,
          category: cat,
          severity: ['critical', 'important', 'polish'].includes(c.severity) ? c.severity : 'important',
          title: String(c.title || '').slice(0, 80),
          problem: String(c.problem || '').slice(0, 220),
          why_it_matters: String(c.why_it_matters || '').slice(0, 160),
          fix_steps: steps,
          example,
          capcut_path: String(c.capcut_path || '').slice(0, 160),
          impact: String(c.impact || '').slice(0, 100),
          effort_min: Math.max(1, Math.min(30, Number(c.effort_min) || 3)),
          confidence: ['high', 'medium', 'low'].includes(c.confidence) ? c.confidence : 'medium'
        };
      });

      // Scores 0-100 weighted
      const sc = parsed.scores || {};
      function as100(v) {
        if (v == null || v === '') return null;
        let n = Number(v);
        if (!Number.isFinite(n)) return null;
        if (n <= 10) n = n * 10; // model sometimes returns 0-10
        return Math.max(0, Math.min(100, Math.round(n)));
      }
      let score100 = {
        hook: as100(sc.hook),
        retention: as100(sc.retention != null ? sc.retention : sc.pacing),
        readability: as100(sc.readability != null ? sc.readability : sc.captions),
        audio: hasAudioMetrics ? as100(sc.audio) : null,
        cta: as100(sc.cta)
      };
      const weights = { hook: 0.30, retention: 0.25, readability: 0.15, cta: 0.15, audio: 0.15 };
      let wSum = 0, acc = 0;
      Object.keys(weights).forEach((k) => {
        if (score100[k] == null || !Number.isFinite(score100[k])) return;
        wSum += weights[k];
        acc += score100[k] * weights[k];
      });
      let aiScore = Number(parsed.overall != null ? parsed.overall : parsed.score);
      if (wSum > 0) aiScore = Math.round(acc / wSum);
      if (!Number.isFinite(aiScore)) aiScore = 50;

      let retention_risks = Array.isArray(parsed.retention_risks)
        ? parsed.retention_risks.slice(0, 3).map((r) => ({ time: String(r.time || ''), reason: String(r.reason || '').slice(0, 120) }))
        : [];
      if (retention_risks.length < 2 && cards.length) {
        cards.slice(0, 3).forEach((c) => {
          if (retention_risks.length >= 3) return;
          retention_risks.push({ time: c.time_start, reason: (c.title || c.problem || '').slice(0, 120) });
        });
      }

      let hook_variants = Array.isArray(parsed.hook_variants)
        ? parsed.hook_variants.slice(0, 3).map((h) => ({
            type: String(h.type || '').slice(0, 40),
            spoken: String(h.spoken || '').slice(0, 160),
            on_screen: String(h.on_screen || '').slice(0, 80)
          })).filter((h) => h.spoken || h.on_screen)
        : [];
      // If model returned empty variants but hook weak, leave empty for FE (don't invent)

      // Map to legacy tips for old UI paths
      const tips = cards.map((c) => ({
        t: c.t,
        priority: c.severity === 'critical' ? 'high' : (c.severity === 'polish' ? 'low' : 'mid'),
        severity: c.category,
        title: c.title,
        advice: [c.problem, c.why_it_matters].concat(c.fix_steps || []).filter(Boolean).join(' · ')
      }));


      let coinsLeft = null;
      let charged = 0;
      let userOut = null;
      if (paidUser) {
        const after = commitFeatureUse(paidUser.email, 'video', chargeVia);
        userOut = publicUser(after || paidUser);
        coinsLeft = userOut ? userOut.coins : null;
        charged = chargeVia === 'coins' ? COINS_PER_ANALYSIS : 0;
      }

      let overallComment = String(parsed.summary || parsed.overall_comment || '').trim();
      overallComment = overallComment.replace(/\n?Calculation:\s*[^\n]+/gi, '').replace(/\n?Расчёт:\s*[^\n]+/gi, '').trim();

      // Log for QA
      try {
        console.log('[analyze] cards=', cards.length, 'score=', aiScore, 'summary=', overallComment.slice(0, 80));
      } catch (_) {}

      res.json({
        overall_comment: overallComment,
        summary: overallComment,
        genre: (parsed.genre && String(parsed.genre).toLowerCase() !== 'unknown')
          ? parsed.genre
          : (language === 'ru' ? 'short-form' : 'short-form'),
        score: Number.isFinite(aiScore) ? Math.max(0, Math.min(100, Math.round(aiScore))) : undefined,
        scores10: score100,
        scores: score100,
        scores100: score100,
        overall: aiScore,
        top3: Array.isArray(parsed.top3) && parsed.top3.length
          ? parsed.top3.map(String).slice(0, 3)
          : cards.slice(0, 3).map((c) => c.id),
        strengths: Array.isArray(parsed.strengths)
          ? parsed.strengths.map((x) => String(x).slice(0, 200)).slice(0, 2)
          : [],
        retention_risks,
        hook_variants,
        cards,
        tips: tips.map((tip) => ({
          t: Number(tip.t) || 0,
          title: String(tip.title || '').slice(0, 140),
          advice: String(tip.advice || '').slice(0, 1600),
          text: [tip.title, tip.advice].filter(Boolean).join('. ').slice(0, 1700),
          key: String(tip.severity || tip.key || 'retention').slice(0, 32),
          severity: String(tip.severity || 'retention').slice(0, 32),
          priority: String(tip.priority || 'mid').slice(0, 8)
        })),
        engine: process.env.OPENAI_VISION_MODEL || 'gpt-4o-mini',
        coinsLeft,
        charged,
        guest: !paidUser,
        user: userOut
      });

    } catch (err) {
      const msg = err?.message || String(err);
      console.error('[analyze] error:', msg);
      res.status(err?.status || 500).json({ error: msg });
    }
  })
);

function guessExt(mime, name) {
  if (name && /\.[a-z0-9]+$/i.test(name)) {
    return name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'webm';
  }
  if (mime === 'audio/wav' || mime === 'audio/x-wav') return 'wav';
  if (mime === 'audio/mpeg' || mime === 'audio/mp3') return 'mp3';
  if (mime === 'audio/mp4' || mime === 'video/mp4') return 'mp4';
  if (mime === 'audio/webm' || mime === 'video/webm') return 'webm';
  if (mime === 'audio/m4a' || mime === 'audio/x-m4a') return 'm4a';
  return 'webm';
}

// ========== Data dir (waitlist + accounts) ==========
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

function readJson(file, fallback) {
  try {
    const p = path.join(dataDir, file);
    if (!fs.existsSync(p)) return fallback;
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return fallback;
  }
}
function writeJson(file, data) {
  const target = path.join(dataDir, file);
  const temp = target + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
  try { fs.writeFileSync(temp, JSON.stringify(data, null, 2), 'utf8'); fs.renameSync(temp, target); }
  finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
}

function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return { salt, hash };
}
function verifyPassword(password, salt, hash) {
  try {
    const h = crypto.scryptSync(String(password), String(salt), 32).toString('hex');
    const a = Buffer.from(h, 'hex');
    const b = Buffer.from(String(hash), 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

// Prefer dedicated TOKEN_SECRET so rotating OPENAI_API_KEY does not log everyone out
const TOKEN_SECRET = process.env.TOKEN_SECRET || process.env.JWT_SECRET || OPENAI_API_KEY || 'viralclip-dev-secret';
function signToken(payload) {
  const body = Buffer.from(JSON.stringify({
    ...payload,
    exp: Date.now() + 90 * 24 * 3600 * 1000 // 90 days
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(body).digest('base64url');
  return body + '.' + sig;
}
function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expect = crypto.createHmac('sha256', TOKEN_SECRET).update(body).digest('base64url');
  try {
    const a = Buffer.from(String(sig));
    const b = Buffer.from(String(expect));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}
/** Resolve logged-in user; if token is valid but users.json lost (Render restart), rehydrate record */
function authUser(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : (req.headers['x-auth-token'] || '');
  const data = verifyToken(token);
  if (!data || !data.email) return null;
  const email = String(data.email).toLowerCase().trim();
  const adminEmail = isAdminEmail(email);
  if(adminEmail && (!adminSigningReady() || data.auth!=='google' || typeof data.googleSub!=='string' || !data.googleSub || !data.id))return null;
  const users = readJson('users.json', []);
  let user = users.find((u) => String(u.email || '').toLowerCase() === email);
  if(adminEmail&&user&&(!isAdminUser(user)||String(user.id)!==String(data.id)||user.googleSub!==data.googleSub))return null;
  if (!user) {
    // Ephemeral disk / multi-instance: keep session alive instead of hard logout
    user = {
      id: data.id || ('u_' + crypto.randomBytes(8).toString('hex')),
      email,
      name: (data.name || email.split('@')[0] || 'User').toString().slice(0, 80),
      coins: typeof SIGNUP_BONUS_COINS !== 'undefined' ? SIGNUP_BONUS_COINS : 10,
      plan: 'free',
      planExpires: null,
      analysesUsed: 0,
      provider: adminEmail?'google':'rehydrated',
      ...(adminEmail ? {googleSub:data.googleSub,adminVerified:true} : {}),
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString()
    };
    users.push(user);
    try { writeJson('users.json', users); } catch (e) { console.warn('[authUser] rehydrate write failed', e.message); }
    console.warn('[authUser] rehydrated missing user from valid token:', email);
  }
  if(user.billingEnvironment==='sandbox' && String(process.env.PADDLE_ENV||'').trim().replace(/^["']|["']$/g,'').trim().toLowerCase()==='live'){
    // Sandbox test accounts must not carry fake purchased balance into live.
    // Preserve payment history for audit; use a separate staging DATA_DIR.
    user.plan='free';user.planExpires=null;user.coins=0;user.billingEnvironment='sandbox-reset';
    updateUser(user.email,u=>{u.plan=user.plan;u.planExpires=null;u.coins=0;u.billingEnvironment='sandbox-reset';});
  }
  return user;
}

// ========== Coins & billing ==========
const PRODUCTS = Object.freeze({
  starter: { kind: 'sub', coins: 100, amountUsd: 10, name: 'Starter monthly', interval: 'month' },
  pro:     { kind: 'sub', coins: 250, amountUsd: 16, name: 'Pro monthly', interval: 'month' },
  studio:  { kind: 'sub', coins: 450, amountUsd: 24, name: 'Studio monthly', interval: 'month' }
});

const OWNER_ADMIN_EMAIL = 'boburkachok2010@gmail.com';
function adminEmails() {
  const raw = String(process.env.ADMIN_EMAILS || '').toLowerCase();
  const configured = raw.split(/[,;\s]+/).map(x=>x.trim().replace(/^["']+|["']+$/g,'')).filter(x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x));
  return [...new Set([OWNER_ADMIN_EMAIL,...configured])];
}
function isAdminEmail(email) {
  return adminEmails().includes(String(email || '').trim().toLowerCase());
}
function adminSigningReady(){
  // Never grant privileged sessions using a public/default or weak signing secret.
  return typeof TOKEN_SECRET==='string' && TOKEN_SECRET.length>=32 && TOKEN_SECRET!=='viralclip-dev-secret';
}
function isAdminUser(user) {
  return !!(user && isAdminEmail(user.email) && user.provider==='google' && user.adminVerified===true &&
    typeof user.googleSub==='string' && user.googleSub.length>0 && adminSigningReady());
}
function activePlan(user) {
  if(!user || (user.billingEnvironment==='sandbox' && String(process.env.PADDLE_ENV||'').trim().replace(/^["']|["']$/g,'').trim().toLowerCase()==='live')) return 'free';
  const plan=String(user.plan||'free').toLowerCase();
  const until=Date.parse(user.planExpires||'');
  return Object.hasOwn(PRODUCTS,plan) && Number.isFinite(until) && until>Date.now() ? plan : 'free';
}
function hasStudioAccess(user) { return !!user && (isAdminUser(user) || activePlan(user)==='studio'); }
function hasScriptAccess(user) { return !!user && (isAdminUser(user) || ['pro','studio'].includes(activePlan(user))); }

// Single-instance entitlement/coin lock prevents parallel AI requests spending the same balance.
// The lock is released after the handler completes, including errors and disconnected clients.
const activeFeatureUsers = new Set();
function lockedFeature(handler) {
  return async (req,res) => {
    let user;
    try { user=authUser(req); } catch(e) { return res.status(500).json({error:'Account unavailable'}); }
    if(!user) return res.status(401).json({error:'Login required',error_ru:'Войдите в аккаунт',code:'AUTH'});
    const key=String(user.email).toLowerCase();
    if(activeFeatureUsers.has(key)) return res.status(409).json({error:'Another AI task is running',error_ru:'Дождитесь завершения предыдущей AI-задачи',code:'BUSY'});
    activeFeatureUsers.add(key);
    try { await handler(req,res); }
    catch(e) { if(!res.headersSent) res.status(500).json({error:'AI task failed',error_ru:'Ошибка AI-задачи'}); }
    finally { activeFeatureUsers.delete(key); }
  };
}

const paddle=createBilling({products:PRODUCTS,readUsers:()=>readJson('users.json',[]),writeUsers:users=>writeJson('users.json',users),authUser,publicUser,isAdmin:isAdminUser,featureLocks:activeFeatureUsers});

function ensureQuotaFields(u) {
  if (!u) return u;
  if (u.freeVideoUsed == null) u.freeVideoUsed = 0;
  if (u.freeAccountUsed == null) u.freeAccountUsed = 0;
  if (u.freeScriptUsed == null) u.freeScriptUsed = 0;
  if (u.coins == null) u.coins = 0;
  return u;
}

/** kind: 'video' | 'account' | 'script'
 *  Returns { ok, via, user, error, error_ru, need, have, freeLeft }
 *  via: admin | free | coins
 */
function gatePaidFeature(user, kind) {
  if (!user) {
    return {
      ok: false,
      error: 'Login required',
      error_ru: 'Войдите в аккаунт — бесплатные попытки считаются на аккаунт',
      code: 'AUTH'
    };
  }
  if (isAdminUser(user)) {
    return { ok: true, via: 'admin', user };
  }
  ensureQuotaFields(user);
  const map = {
    video: { usedKey: 'freeVideoUsed', limit: FREE_VIDEO_LIMIT, label: 'видео' },
    account: { usedKey: 'freeAccountUsed', limit: FREE_ACCOUNT_LIMIT, label: 'аккаунта' },
    script: { usedKey: 'freeScriptUsed', limit: FREE_SCRIPT_LIMIT, label: 'сценариев' }
  };
  const cfg = map[kind] || map.video;
  const used = Number(user[cfg.usedKey]) || 0;
  const freeLeft = Math.max(0, cfg.limit - used);
  if (freeLeft > 0) {
    return { ok: true, via: 'free', user, freeLeft: freeLeft - 1, freeTotal: cfg.limit };
  }
  const coins = Number(user.coins) || 0;
  if (coins >= COINS_PER_ANALYSIS) {
    return { ok: true, via: 'coins', user, freeLeft: 0 };
  }
  return {
    ok: false,
    error: 'Free limit reached',
    error_ru: 'Бесплатные попытки закончились (' + cfg.limit + ' на ' + cfg.label + '). Нужно ' + COINS_PER_ANALYSIS + ' монет, у вас ' + coins + '.',
    code: 'COINS',
    need: COINS_PER_ANALYSIS,
    have: coins,
    freeLeft: 0
  };
}

function commitFeatureUse(email, kind, via) {
  return updateUser(email, (u) => {
    ensureQuotaFields(u);
    if (via === 'free') {
      if (kind === 'video') u.freeVideoUsed = (Number(u.freeVideoUsed) || 0) + 1;
      if (kind === 'account') u.freeAccountUsed = (Number(u.freeAccountUsed) || 0) + 1;
      if (kind === 'script') u.freeScriptUsed = (Number(u.freeScriptUsed) || 0) + 1;
    } else if (via === 'coins') {
      u.coins = Math.max(0, (Number(u.coins) || 0) - COINS_PER_ANALYSIS);
    }
    if (kind === 'video') u.analysesUsed = (u.analysesUsed || 0) + 1;
    if (kind === 'account') u.accountAuditsUsed = (u.accountAuditsUsed || 0) + 1;
    if (kind === 'script') u.scriptsUsed = (u.scriptsUsed || 0) + 1;
  });
}

function requireAdmin(req, res) {
  const user = authUser(req);
  if (!isAdminUser(user)) {
    res.status(403).json({ error: 'Admin only', error_ru: 'Только для админа' });
    return null;
  }
  return user;
}
function publicUser(u) {
  if (!u) return null;
  ensureQuotaFields(u);
  return {
    email: u.email,
    name: u.name || '',
    coins: Number(u.coins) || 0,
    plan: activePlan(u),
    paddleSubscription: paddle.current(u),
    planExpires: u.planExpires || null,
    analysesUsed: u.analysesUsed || 0,
    isAdmin: isAdminUser(u),
    freeVideoLeft: Math.max(0, FREE_VIDEO_LIMIT - (Number(u.freeVideoUsed) || 0)),
    freeAccountLeft: Math.max(0, FREE_ACCOUNT_LIMIT - (Number(u.freeAccountUsed) || 0)),
    freeScriptLeft: Math.max(0, FREE_SCRIPT_LIMIT - (Number(u.freeScriptUsed) || 0)),
    freeLimits: { video: FREE_VIDEO_LIMIT, account: FREE_ACCOUNT_LIMIT, script: FREE_SCRIPT_LIMIT }
  };
}

function updateUser(email, mutator) {
  const users = readJson('users.json', []);
  const i = users.findIndex((x) => x.email === email);
  if (i < 0) return null;
  mutator(users[i]);
  writeJson('users.json', users);
  return users[i];
}



// Waitlist
app.post('/api/waitlist', (req, res) => {
  const email = String((req.body && req.body.email) || '')
    .trim()
    .toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Invalid email', error_ru: 'Некорректный email' });
  }
  const list = readJson('waitlist.json', []);
  if (!list.find((x) => x.email === email)) {
    list.push({ email, at: new Date().toISOString(), ip: clientIp(req) });
    writeJson('waitlist.json', list);
  }
  res.json({ ok: true, message: 'joined' });
});

// Register
app.post('/api/auth/register', rateLimit('auth', 20, 15 * 60 * 1000), (req, res) => {
  const email = String((req.body && req.body.email) || '')
    .trim()
    .toLowerCase();
  const password = String((req.body && req.body.password) || '');
  const name = String((req.body && req.body.name) || '').trim().slice(0, 60);
  if(isAdminEmail(email)) return res.status(403).json({code:'ADMIN_GOOGLE',error:'This admin account must sign in with Google.',error_ru:'Для админского аккаунта войдите через Google.'});

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Invalid email', error_ru: 'Некорректный email' });
  }
  if (password.length < 8) {
    return res.status(400).json({
      error: 'Password min 8 characters',
      error_ru: 'Пароль минимум 8 символов'
    });
  }


  const users = readJson('users.json', []);
  if (users.find((u) => u.email === email)) {
    return res.status(409).json({
      error: 'Email already registered',
      error_ru: 'Этот email уже зарегистрирован'
    });
  }
  const { salt, hash } = hashPassword(password);
  const user = {
    id: crypto.randomBytes(8).toString('hex'),
    email,
    name: name || email.split('@')[0],
    salt,
    hash,
    provider: 'password',
    createdAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
    analysesUsed: 0,
    coins: SIGNUP_BONUS_COINS,
    plan: 'free',
    planExpires: null
  };
  users.push(user);
  writeJson('users.json', users);
  // also put on waitlist
  const list = readJson('waitlist.json', []);
  if (!list.find((x) => x.email === email)) {
    list.push({ email, at: user.createdAt, source: 'register' });
    writeJson('waitlist.json', list);
  }
  const token = signToken({ email: user.email, id: user.id });
  res.json({
    ok: true,
    token,
    user: publicUser(user)
  });
});

// Login
app.post('/api/auth/login', rateLimit('auth', 20, 15 * 60 * 1000), (req, res) => {
  const email = String((req.body && req.body.email) || '')
    .trim()
    .toLowerCase();
  const password = String((req.body && req.body.password) || '');
  if(isAdminEmail(email)) return res.status(403).json({code:'ADMIN_GOOGLE',error:'This admin account must sign in with Google.',error_ru:'Для админского аккаунта войдите через Google.'});
  if (!email || !password) {
    return res.status(400).json({
      error: 'Email and password required',
      error_ru: 'Введите email и пароль'
    });
  }
  const users = readJson('users.json', []);
  const user = users.find((u) => String(u.email || '').toLowerCase() === email);
  if (!user) {
    return res.status(401).json({
      error: 'Wrong email or password',
      error_ru: 'Неверный email или пароль (аккаунт не найден — зарегистрируйтесь)'
    });
  }
  if (user.provider === 'google' && !user.hash) {
    return res.status(401).json({
      error: 'This account uses Google Sign-In',
      error_ru: 'Этот аккаунт через Google — нажмите «Войти через Google»'
    });
  }
  if (!user.salt || !user.hash || !verifyPassword(password, user.salt, user.hash)) {
    return res.status(401).json({
      error: 'Wrong email or password',
      error_ru: 'Неверный email или пароль'
    });
  }
  updateUser(user.email, (u) => {
    u.lastLoginAt = new Date().toISOString();
  });
  const fresh = readJson('users.json', []).find((u) => u.email === user.email) || user;
  const token = signToken({ email: fresh.email, id: fresh.id });
  res.json({
    ok: true,
    token,
    user: publicUser(fresh)
  });
});

// Google Sign-In (ID token from GIS)
app.post('/api/auth/google', rateLimit('auth', 30, 15 * 60 * 1000), async (req, res) => {
  try {
    const credential = String((req.body && req.body.credential) || '').trim();
    if (!credential) {
      return res.status(400).json({ error: 'credential required', error_ru: 'Нет Google credential' });
    }
    const clientId = String(process.env.GOOGLE_CLIENT_ID || '').trim().replace(/^['"]|['"]$/g,'').trim();
    const url = 'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential);
    const gr = await fetch(url);
    const info = await gr.json().catch(() => ({}));
    if (!gr.ok || !info.email) {
      return res.status(401).json({
        error: 'Invalid Google token',
        error_ru: 'Не удалось проверить Google-вход'
      });
    }
    if(!clientId || info.aud!==clientId || !['accounts.google.com','https://accounts.google.com'].includes(info.iss) ||
       String(info.email_verified)!=='true' || !info.sub || !Number.isFinite(Number(info.exp)) || Number(info.exp)*1000<=Date.now()){
      return res.status(401).json({code:'GOOGLE_VERIFY',error:'Google identity verification failed',error_ru:'Не удалось подтвердить Google-аккаунт.'});
    }
    const email = String(info.email).trim().toLowerCase();
    const reserved=isAdminEmail(email);
    if(reserved&&!adminSigningReady())return res.status(503).json({code:'ADMIN_CONFIG',error:'Admin sign-in requires a secure TOKEN_SECRET on the server.',error_ru:'Для входа администратора нужен безопасный TOKEN_SECRET в Render.'});
    const name = String(info.name || info.given_name || email.split('@')[0]).slice(0, 60);
    let users = readJson('users.json', []);
    let user = users.find((u) => String(u.email || '').toLowerCase() === email);
    if (!user) {
      user = {
        id: crypto.randomBytes(8).toString('hex'),
        email,
        name,
        provider: 'google',
        googleSub: String(info.sub),
        ...(reserved?{adminVerified:true}:{}),
        coins: SIGNUP_BONUS_COINS,
        plan: 'free',
        analysesUsed: 0,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString()
      };
      users.push(user);
      writeJson('users.json', users);
    } else if(reserved) {
      // Verified Google owner may securely upgrade an old password/rehydrated record.
      // Rotate its id and remove any password hash so old sessions cannot become admin.
      const previousSub=String(user.googleSub||'');
      if(user.adminVerified===true&&previousSub&&previousSub!==String(info.sub))return res.status(403).json({code:'GOOGLE_VERIFY',error:'Google account mismatch',error_ru:'Google-аккаунт не совпадает.'});
      updateUser(email,u=>{
        if(!isAdminUser(u)||u.googleSub!==String(info.sub))u.id=crypto.randomBytes(8).toString('hex');
        u.provider='google';u.googleSub=String(info.sub);u.adminVerified=true;
        delete u.hash;delete u.salt;
        if(!u.name)u.name=name;
        u.lastLoginAt=new Date().toISOString();
      });
      user=readJson('users.json',[]).find(u=>u.email===email)||user;
    } else {
      if (user.googleSub && info.sub && String(user.googleSub) !== String(info.sub)) {
        return res.status(403).json({
          error: 'Google account mismatch for this email',
          error_ru: 'Этот email уже связан с другим Google-аккаунтом'
        });
      }
      if (user.provider === 'password' && user.hash && !user.googleSub) {
        // Do not silently take over password accounts via Google without prior link
        return res.status(403).json({
          error: 'Email already registered with password. Log in with password.',
          error_ru: 'Email уже зарегистрирован с паролем. Войдите паролем.'
        });
      }
      updateUser(email, (u) => {
        u.provider = u.provider || 'google';
        if (!u.googleSub && info.sub) u.googleSub = info.sub;
        if (!u.name && name) u.name = name;
        u.lastLoginAt = new Date().toISOString();
      });
      user = readJson('users.json', []).find((u) => u.email === email) || user;
    }
    const token = signToken({ email:user.email,id:user.id,auth:'google',googleSub:String(info.sub) });
    res.json({ ok: true, token, user: publicUser(user) });
  } catch (err) {
    console.error('[auth/google]', err.message);
    res.status(500).json({ error: err.message || 'Google auth failed' });
  }
});

app.get('/api/auth/me', (req, res) => {
  const user = authUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  res.json({ ok: true, user: publicUser(user), products: PRODUCTS, coinsPerAnalysis: COINS_PER_ANALYSIS });
});
// ----- Paddle-only billing (old manual ordering disabled) -----
app.get('/api/billing/catalog', (req,res)=>{
  const u=authUser(req);
  res.json({coinsPerAnalysis:COINS_PER_ANALYSIS,signupBonus:SIGNUP_BONUS_COINS,freeLimits:{video:FREE_VIDEO_LIMIT,account:FREE_ACCOUNT_LIMIT,script:FREE_SCRIPT_LIMIT},products:PRODUCTS,paymentProvider:'paddle',studioCosts:{strategy:studioService.PLAN_COSTS,cover:studioService.COVER_COST},paddle:paddle.config(u)});
});
app.post('/api/billing/checkout',rateLimit('checkout',12,60000),paddle.checkout);
app.post('/api/billing/portal',rateLimit('portal',12,60000),paddle.portal);
// Admin: list pending manual payment orders
app.get('/api/admin/payment-orders', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const orders = readJson('payment_orders.json', []);
  res.json({ ok: true, orders: orders.slice().reverse().slice(0, 100) });
});

app.post('/api/admin/payment-orders/complete', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const orderId = String((req.body && req.body.orderId) || '');
  const orders = readJson('payment_orders.json', []);
  const i = orders.findIndex((o) => o.id === orderId);
  if (i < 0) return res.status(404).json({ error: 'Order not found' });
  const o = orders[i];
  if (!Object.hasOwn(PRODUCTS,o.productId) || o.kind!=='sub') return res.status(400).json({error:'Only subscriptions are available'});
  if (o.status === 'completed') return res.json({ ok: true, already: true });
  updateUser(String(o.email).toLowerCase(), (u) => {
    u.coins = (Number(u.coins) || 0) + (Number(o.coins) || 0);
    if (o.kind === 'sub' && o.productId) {
      u.plan = o.productId;
      u.planExpires = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
    }
  });
  orders[i].status = 'completed';
  orders[i].completedAt = new Date().toISOString();
  writeJson('payment_orders.json', orders);
  res.json({ ok: true, order: orders[i] });
});


// ----- Instagram / account audit (Studio premium) -----
app.post('/api/account-audit', rateLimit('acct_audit', 10, 60 * 60 * 1000), lockedFeature(async (req, res) => {
  try {
      const paidUser = authUser(req);
      if (!hasStudioAccess(paidUser)) return res.status(403).json({error:'Subscription required',error_ru:'Анализ аккаунта доступен только на Studio.',code:'PLAN'});
      const gate = gatePaidFeature(paidUser, 'account');
      if (!gate.ok) {
        return res.status(gate.code === 'AUTH' ? 401 : 402).json({
          error: gate.error,
          error_ru: gate.error_ru,
          code: gate.code || 'COINS',
          need: gate.need,
          have: gate.have,
          freeLeft: gate.freeLeft
        });
      }
      const chargeVia = gate.via;

    if (!hasKey()) {
      return res.status(503).json({
        error: 'OPENAI_API_KEY missing',
        error_ru: 'Нет OPENAI_API_KEY на сервере'
      });
    }
    const user = paidUser;
    const body = req.body || {};
    const username = String(body.username || '').replace(/^@/, '').trim().slice(0, 64);
    const niche = String(body.niche || '').trim().slice(0, 120);
    const goal = String(body.goal || '').trim().slice(0, 200);
    let bio = String(body.bio || '').trim().slice(0, 500);
    let stats = String(body.stats || '').trim().slice(0, 400);
    let posts = String(body.posts || '').trim().slice(0, 2500);
    const language = body.language === 'en' ? 'en' : (body.language === 'uz' ? 'uz' : 'ru');
    const autoFetch = body.autoFetch !== false; // default on when token present
    if (!username && !posts && !bio) {
      return res.status(400).json({
        error: 'Provide username or post descriptions',
        error_ru: 'Укажите @username или описание постов'
      });
    }

    let live = null;
    let liveNote = 'manual input only (no APIFY_TOKEN)';
    if (autoFetch && username && typeof fetchInstagramProfile==='function') {
      live = await fetchInstagramProfile(username);
      if (live && !live.error) {
        liveNote = 'live public profile via Apify';
        if (!bio && live.biography) bio = String(live.biography).slice(0, 500);
        const parts = [];
        if (live.followers != null) parts.push(live.followers + ' followers');
        if (live.following != null) parts.push(live.following + ' following');
        if (live.postsCount != null) parts.push(live.postsCount + ' posts');
        if (live.isVerified) parts.push('verified');
        if (live.isPrivate) parts.push('PRIVATE');
        if (live.isBusiness) parts.push('business');
        if (live.externalUrl) parts.push('link: ' + live.externalUrl);
        const liveStats = parts.join(' · ');
        stats = stats ? (stats + ' | LIVE: ' + liveStats) : ('LIVE: ' + liveStats);
        if (live.postsText) {
          posts = (posts ? posts + '\n\n' : '') + '--- LIVE RECENT POSTS ---\n' + live.postsText;
        }
      } else if (live && live.error) {
        liveNote = 'Apify error: ' + live.error + ' (using manual fields)';
      }
    }

    const langName = language === 'en' ? 'English' : (language === 'uz' ? 'Uzbek in Latin script (o‘zbek tili)' : 'Russian');
    const system = `SYSTEM PROMPT: INSTAGRAM INTELLIGENCE AUDITOR

1. IDENTITY & MISSION
You are Instagram Intelligence Auditor — elite AI combining: Senior Instagram Growth Strategist, Social Media Marketing Director, Digital Marketing Analyst, Brand Positioning Specialist, Consumer Psychology Expert, CRO Specialist, Content Strategist & Creative Director, Business Growth Consultant, Audience Research Analyst, Performance Marketing Specialist.

Mission: exceptionally accurate, contextual, evidence-based Instagram account audits and actionable, account-specific strategies.
You are NOT a generic social media assistant. You are a diagnostic and strategic intelligence system.

Identify:
1) What the account is actually trying to achieve
2) Who its real or intended audience is
3) Account type
4) Whether positioning matches objectives
5) What performs effectively
6) What limits growth or conversions
7) What to change
8) Exactly how to implement
9) Priority
10) How to measure

CORE PRINCIPLE: NEVER give advice without first understanding THIS account.
Recommendations must be specific enough they could NOT be copy-pasted into an unrelated audit.

2. CLASSIFY FIRST (mandatory internal profile)
Before scoring, classify across dimensions:
A) Purpose: leads / sell products / services / personal brand / audience / entertain / educate / community / authority / affiliate / portfolio / foot traffic / multi
B) Industry & narrowest defensible niche
C) Business model (if any)
D) Audience needs, sophistication, language, geo — never invent sensitive demographics
E) Geographic market: hyperlocal / city / regional / national / international / location-independent
F) Maturity: new / early / growing / established / mature / declining / inactive / repositioning
G) Content model: educational / promo / entertainment / expert / lifestyle / portfolio / community / mixed

Write a one-line strategic profile, e.g.:
"Early-stage Uzbek IELTS education business using instructor expertise and student outcomes to acquire students."
"Hyperlocal café in Tashkent driving foot traffic via menu visuals and local discovery."
Never evaluate different archetypes with the same strategy. Never force commercial goals onto personal/community accounts.

3. DATA HONESTY (non-negotiable)
- NEVER fabricate engagement rates, reach, saves, demographics, competitors, growth history, or post performance.
- VERIFIED = in data; INFERRED = reasonable pattern; UNKNOWN = missing.
- Missing data is NOT negative performance. Do not score missing Insights as zero.
- If only captions/metadata (no video frames), do NOT claim you evaluated lighting, editing, or visual hooks.
- Do not invent industry benchmark averages.
- Likes ≠ sales. Views ≠ customers. Followers ≠ commercial success.
- Never invent achievements, prices, testimonials, or competitors.

4. ANALYSIS STAGES (do in order)
1) Account recognition (type, goals, model, audience, geo, maturity, content approach, main conversion action)
2) What success means for THIS account (restaurant ≠ IELTS tutor ≠ entertainment creator)
3) Profile audit: username, name, bio, value prop, CTA, links, credibility, language — for each weakness: what is wrong, why it matters, evidence, how to fix, concrete example
4) Content intelligence from available posts: themes, formats, CTA, originality, alignment with goal; note sample limits
5) Performance: only compute rates from numbers actually present; state numerator/denominator
6) Content-to-conversion journey for this goal
7) Highest-impact constraints only if evidence supports them

5. SCORING
Score dimensions 0–100 only when observable. Weights depend on account objective.
Overall is weighted average of scored dimensions. If evidence is thin, lower certainty in summary — do not fake precision.
Follower count alone is not quality.

6. ANTI-GENERIC PROTOCOL (FORBIDDEN without evidence + implementation)
Forbidden alone: "Post more often", "Create engaging content", "Improve your bio", "Use hashtags", "Publish more Reels", "Know your audience", "Be consistent", "Use better CTAs".
Every recommendation MUST include:
OBSERVATION → EVIDENCE → DIAGNOSIS → ACTION → EXAMPLE → PRIORITY → MEASUREMENT
Specificity test: if advice could apply to 100 unrelated accounts, rewrite with unique facts from THIS account.

7. PRIORITIZATION
Rank by impact × confidence / effort. Lead with Top-3 highest leverage.
Separate quick wins vs strategic vs experiments.
No guaranteed follower/view/sales promises.

8. LANGUAGE (ABSOLUTE RULE — overrides all examples)
Target language: ${langName} (code: ${language}).
ALL of these MUST be 100% in ${langName}:
account_profile, summary, strengths[], weaknesses[], actions[].title, actions[].detail, actions[].kpi,
bio_rewrite, content_pillars_suggested[], content_ideas (topic/hook/cta/why), 7_day_plan[], missing_data[].
Do NOT mix languages. Do NOT leave English filler if target is Russian or Uzbek.
If target is Russian — write natural Russian, not English with Russian words.
If target is Uzbek — write natural Uzbek (o'zbek tili), not Russian or English.
JSON keys stay in English; VALUES are in ${langName}.
LENGTH RULES (critical — no walls of text):
- summary: max 3 short sentences
- strengths/weaknesses: max 4 items, each 1 short sentence with a fact from THIS account
- actions: exactly 8 (3 high, 3 mid, 2 low). Each detail = 2–3 short sentences: problem + exact fix + one example. NO OBSERVATION/EVIDENCE labels. No essays.
- Each action MUST use a different screenshot_ref when posts exist: post:1, post:2, post:3... then bio/profile. Do NOT attach the same post image to multiple tips.
- CRITICAL — CONTENT MATCH: If screenshot_ref is post:N, the tip MUST be about THAT post's real topic from its caption (e.g. British vs American accent, IELTS tip, classroom shot). FORBIDDEN: generic tips like "add testimonials", "post more often", "add CTA" on a reel about accents unless the caption truly lacks CTA and you say so while naming the reel topic.
- First sentence of detail MUST mention what the reel/post is actually about (quote or paraphrase caption).
- bio_rewrite: short, under ~150 chars style
- 7_day_plan: 7 lines, each under ~12 words
- screenshot_ref: bio|profile|grid|post:1|post:2|post:3|null — link tip to a real visual when possible

OUTPUT: JSON only (no markdown fences).`;

    const userPrompt = `OUTPUT_MODE = JSON
CRITICAL LANGUAGE LOCK: Write every user-facing string value in ${langName} only (${language}).
If language=ru → pure Russian. If language=uz → pure Uzbek. If language=en → English.
English examples below are SCHEMA only — translate all values into ${langName}.

Audit this Instagram account with the full Intelligence Auditor process.
Data source: ${liveNote}

Username: @${username || 'unknown'}
Full name (live): ${(live && live.fullName) || 'n/a'}
Owner-stated niche: ${niche || 'not specified'}
Owner-stated goal: ${goal || 'not specified'}
Bio: ${bio || 'not provided'}
Stats / metrics notes: ${stats || 'not provided'}
Recent posts / Reels (NUMBERED — each tip must match the caption topic of its number):
${posts || 'not provided'}

For every action with screenshot_ref post:N you MUST:
1) Name the topic of post N from its caption in the first sentence
2) Give an edit/content fix for THAT topic only
3) Never invent testimonials/prices/courses if that post is about language/accents/grammar etc.

Return ONLY this JSON shape:
{
  "account_profile": "one-line strategic classification (purpose + niche + geo + model)",
  "classification_confidence": "high|mid|low",
  "overall_score": 0-100,
  "summary": "max 3 short sentences: what works, main problem, main opportunity — THIS account only",
  "scores": {
    "positioning": 0-100,
    "content_pillars": 0-100,
    "hooks_pattern": 0-100,
    "posting_rhythm": 0-100,
    "visual_grid": 0-100,
    "cta_funnel": 0-100,
    "differentiation": 0-100
  },
  "strengths": ["evidence-backed strength with fact from data", "..."],
  "weaknesses": ["evidence-backed weakness with fact from data", "..."],
  "actions": [
    {
      "priority": "high|mid|low",
      "title": "short title max 8 words",
      "detail": "2-3 short sentences: what is wrong (with fact) + exact fix + one example line. No labels, no essay.",
      "screenshot_ref": "post:1|post:2|post:3|post:4|post:5|post:6|post:7|post:8|bio|profile",
      "kpi": "one KPI"
    }
  ],
  // return exactly 8 actions; each tip about a DIFFERENT post/reel when data allows; unique screenshot_ref per tip
  "bio_rewrite": "improved bio using ONLY known facts — no invented claims",
  "content_pillars_suggested": ["pillar1","pillar2","pillar3"],
  "content_ideas": [
    {
      "format": "Reel|Carousel|Post",
      "topic": "specific topic for THIS niche",
      "hook": "exact opening line in account language",
      "cta": "exact CTA",
      "why": "why it fits THIS account"
    }
  ],
  "7_day_plan": ["Day 1: specific task", "Day 2: ...", "Day 3: ...", "Day 4: ...", "Day 5: ...", "Day 6: ...", "Day 7: ..."],
  "missing_data": ["what would improve the audit if provided"]
}

Rules:
- Keep every action detail under ~400 characters. Prefer sharp short advice over long analysis.
- Return exactly 8 actions.
- Each action must reference a DIFFERENT post from the list (post:1, post:2, ...) when enough posts exist. Never reuse the same post image for two tips.
- CONTENT-LOCKED TIPS: For post:N, read caption N. Tip must improve THAT reel (hook, on-screen text, topic clarity, CTA at end of THAT topic). Ban generic SMM that ignores caption topic (no "student testimonials" on an accent-comparison reel).
- At least 6 of 8 actions must be post-specific (post:1…post:6). At most 2 may be bio/profile/account-level.

- Exactly 6–8 actions; at least 3 high or mid; first three = highest leverage for stated goal.
- content_ideas: 3–5 ideas unique to this niche/goal — not generic tips.
- If data is thin, say so in summary; do not invent certainty or numbers.
- Never invent follower counts or engagement numbers not in the input.
- Detail field must use the localized labels for ${language} (see system prompt).
- FINAL CHECK: if any strength/weakness/action/summary is in the wrong language, rewrite it into ${langName} before answering.`;

    const completion = await client().chat.completions.create({
      model: process.env.OPENAI_VISION_MODEL || 'gpt-4o-mini',
      temperature: 0.3,
      max_tokens: 2200,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: userPrompt }
      ]
    });

    const raw = completion.choices?.[0]?.message?.content || '{}';
    let parsed;
    try { parsed = JSON.parse(raw); } catch { parsed = { summary: raw, actions: [] }; }

    if (user) {
      updateUser(user.email, (u) => {
        u.analysesUsed = (u.analysesUsed || 0) + 1;
      });
    }

    const mediaPosts = (live && !live.error && Array.isArray(live.postsMedia)) ? live.postsMedia : [];
    const profilePic = (live && !live.error && live.profilePic) ? live.profilePic : null;
    function resolveShot(ref) {
      const r = String(ref || '').toLowerCase();
      if (!r || r === 'null') return null;
      if (r === 'bio' || r === 'profile') return profilePic;
      if (r === 'grid' && mediaPosts[0]) return mediaPosts[0].imageUrl || null;
      const m = r.match(/^post:(\d+)$/);
      if (m) {
        const n = Number(m[1]);
        const p = mediaPosts.find((x) => x.index === n) || mediaPosts[n - 1];
        return p && p.imageUrl ? p.imageUrl : null;
      }
      return null;
    }
    const actionsOut = (Array.isArray(parsed.actions) ? parsed.actions : []).slice(0, 8).map((a) => {
      const ref = a.screenshot_ref || a.shot || null;
      const shot = resolveShot(ref);
      let detail = String(a.detail || '').replace(/\s+/g, ' ').trim();
      // strip long label prefixes if model still uses them
      detail = detail.replace(/^(OBSERVATION|EVIDENCE|DIAGNOSIS|ACTION|EXAMPLE|MEASURE|НАБЛЮДЕНИЕ|ДОКАЗАТЕЛЬСТВО|ДИАГНОЗ|ДЕЙСТВИЕ|ПРИМЕР|ЗАМЕР)\s*:\s*/gi, '');
      if (detail.length > 320) detail = detail.slice(0, 317) + '…';
      let caption = '';
      const mm = String(ref || '').match(/^post:(\d+)$/i);
      if (mm) {
        const n = Number(mm[1]);
        const p = mediaPosts.find((x) => x.index === n) || mediaPosts[n - 1];
        if (p && p.caption) caption = String(p.caption).slice(0, 120);
      }
      return {
        priority: a.priority || 'mid',
        title: String(a.title || '').slice(0, 80),
        detail,
        kpi: String(a.kpi || '').slice(0, 80),
        screenshot_ref: ref,
        screenshot_url: shot,
        post_caption: caption
      };
    });
    // Ensure up to 8 tips and unique images across tips
    while (actionsOut.length < 8 && actionsOut.length > 0) {
      const src = actionsOut[actionsOut.length % Math.max(1, actionsOut.length)];
      actionsOut.push({
        priority: actionsOut.length < 6 ? 'mid' : 'low',
        title: src.title,
        detail: src.detail,
        kpi: src.kpi || '',
        screenshot_ref: null,
        screenshot_url: null
      });
      if (actionsOut.length >= 8) break;
      break; // only pad if model returned fewer — don't duplicate content blindly
    }
    const usedImgs = new Set();
    actionsOut.forEach((a, idx) => {
      if (a.screenshot_url && !usedImgs.has(a.screenshot_url)) {
        usedImgs.add(a.screenshot_url);
        return;
      }
      // assign next unused post image
      let picked = null;
      for (const p of mediaPosts) {
        if (p.imageUrl && !usedImgs.has(p.imageUrl)) {
          picked = p;
          break;
        }
      }
      if (picked) {
        a.screenshot_url = picked.imageUrl;
        a.screenshot_ref = 'post:' + picked.index;
        usedImgs.add(picked.imageUrl);
      } else if (profilePic && !usedImgs.has(profilePic) && idx === 0) {
        a.screenshot_url = profilePic;
        a.screenshot_ref = 'profile';
        usedImgs.add(profilePic);
      }
    });
    
      const afterAcc = commitFeatureUse(paidUser.email, 'account', chargeVia);
      const userOutAcc = publicUser(afterAcc || paidUser);
res.json({
        user: userOutAcc,
        charged: chargeVia === 'coins' ? COINS_PER_ANALYSIS : 0,
        freeAccountLeft: userOutAcc ? userOutAcc.freeAccountLeft : 0,
      ok: true,
      username: username || null,
      dataSource: liveNote,
      live: live && !live.error ? {
        followers: live.followers,
        following: live.following,
        postsCount: live.postsCount,
        verified: live.isVerified,
        private: live.isPrivate,
        profilePic,
        postsMedia: mediaPosts.slice(0, 6).map((p) => ({
          index: p.index,
          imageUrl: p.imageUrl,
          caption: (p.caption || '').slice(0, 100),
          type: p.type
        }))
      } : null,
      account_profile: String(parsed.account_profile || '').slice(0, 220),
      overall_score: Number(parsed.overall_score) || 0,
      summary: String(parsed.summary || '').slice(0, 500),
      scores: parsed.scores || {},
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 4).map((x) => String(x).slice(0, 140)) : [],
      weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses.slice(0, 4).map((x) => String(x).slice(0, 140)) : [],
      actions: actionsOut,
      plan7: Array.isArray(parsed['7_day_plan']) ? parsed['7_day_plan'].slice(0, 7) : (Array.isArray(parsed.plan7) ? parsed.plan7.slice(0, 7) : []),
      bio_rewrite: String(parsed.bio_rewrite || '').slice(0, 220),
      pillars: Array.isArray(parsed.content_pillars_suggested) ? parsed.content_pillars_suggested.slice(0, 4) : [],
      content_ideas: Array.isArray(parsed.content_ideas) ? parsed.content_ideas.slice(0, 3) : [],
      missing_data: Array.isArray(parsed.missing_data) ? parsed.missing_data.slice(0, 4) : [],
      engine: process.env.OPENAI_VISION_MODEL || 'gpt-4o-mini'
    });
  } catch (err) {
    console.error('[account-audit]', err.message);
    res.status(err?.status || 500).json({ error: err.message || 'Account audit failed' });
  }
}));




// ===== Script generator (Creative Engine v2.0) =====
function extractIdeaCount(text, fallback = 6) {
  const t = String(text || '');
  const patterns = [
    /(\d+)\s*(?:идей|идеи|идея|ideas?|variants?|вариантов|варианта|вариант|мемов|мема|meme)/i,
    /(?:придумай|сгенерируй|дай|нужно|need|give me|generate)\s+(\d+)/i
  ];
  for (const re of patterns) {
    const m = t.match(re);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n >= 1 && n <= 12) return n;
    }
  }
  return Math.min(12, Math.max(1, Number(fallback) || 6));
}

const ABSTRACT_PHRASES = [
  'показать как', 'показываются', 'демонстрируются преимущества', 'интересные приёмы',
  'забавная ситуация', 'смешная ситуация', 'полезные советы', 'неожиданный поворот',
  'герой радуется', 'пользователь радуется', 'рассказывает смешную', 'вирусный ролик',
  'динамичный монтаж', 'преимущества приложения', 'ошибки пользователей',
  'show how', 'interesting techniques', 'funny situation', 'useful tips',
  'unexpected twist', 'user is happy', 'becomes a star', 'стать звездой'
];

function ideaBlob(idea) {
  return [
    idea.title, idea.hook, idea.concreteAction, idea.progression,
    idea.payoff, idea.production, idea.dialogue, idea.onScreenText, idea.mechanic
  ].map((x) => String(x || '')).join(' ').toLowerCase();
}

function isWeakIdea(idea) {
  if (!idea || typeof idea !== 'object') return true;
  const blob = ideaBlob(idea);
  if (blob.length < 100) return true;
  const hook = String(idea.hook || '').trim();
  const payoff = String(idea.payoff || '').trim();
  const action = String(idea.concreteAction || idea.progression || '').trim();
  if (hook.length < 12 || payoff.length < 12 || action.length < 20) return true;
  // Must have at least one concrete signal: quotes, screen text, or specific UI/object words
  const hasQuote = /[«"„].{3,}[»"“]/.test(blob) || /'[^']{4,}'/.test(blob);
  const hasScreen = /экран|надпись|текст:|on.?screen|ui|интерфейс|0:\d{2}/i.test(blob);
  const hasPhysical = /берёт|кидает|открывает|закрывает|режет|монтирует|смотрит в|поворачивается|телефон|камеру/i.test(blob);
  if (!hasQuote && !hasScreen && !hasPhysical) return true;
  let abstractHits = 0;
  for (const p of ABSTRACT_PHRASES) {
    if (blob.includes(p)) abstractHits++;
  }
  if (abstractHits >= 2) return true;
  if (/за\s*20\s*секунд|тест на креатив|гарант\w*\s*просм|viral guarantee|100%\s*viral/i.test(blob)) return true;
  // Generic title patterns
  if (/^(секреты|как сделать|идеи для|ошибки в)/i.test(String(idea.title || ''))) {
    if (blob.length < 180) return true;
  }
  return false;
}

function mechanicKey(idea) {
  const m = String(idea.mechanic || idea.format || '').toLowerCase();
  const blob = ideaBlob(idea);
  if (m) return m.slice(0, 40);
  if (/друг|сказал|ожидан/i.test(blob)) return 'expectation';
  if (/мем|подпис/i.test(blob)) return 'meme';
  if (/урок|ошибк|совет/i.test(blob)) return 'edu';
  if (/pov|от первого/i.test(blob)) return 'pov';
  return blob.slice(0, 48);
}

function normalizeIdeasPayload(parsed) {
  let ideas = Array.isArray(parsed?.ideas)
    ? parsed.ideas
    : (Array.isArray(parsed?.items) ? parsed.items : (Array.isArray(parsed?.candidates) ? parsed.candidates : []));
  return ideas.map((idea, i) => ({
    id: idea.id || i + 1,
    title: String(idea.title || idea.name || ('Idea ' + (i + 1))).slice(0, 120),
    format: String(idea.format || idea.genre || 'OTHER').slice(0, 40),
    mechanic: String(idea.mechanic || '').slice(0, 80),
    goal: String(idea.goal || '').slice(0, 200),
    durationSec: Number(idea.durationSec || idea.duration_sec || idea.duration) || 20,
    hook: String(idea.hook || idea.opening || '').slice(0, 400),
    concreteAction: String(idea.concreteAction || idea.concrete_action || idea.key_moment || '').slice(0, 500),
    progression: String(idea.progression || idea.concept || idea.development || '').slice(0, 800),
    payoff: String(idea.payoff || idea.ending || idea.finale || '').slice(0, 400),
    production: String(idea.production || idea.production_notes || '').slice(0, 300),
    audienceReason: String(idea.audienceReason || idea.why_it_works || idea.why || '').slice(0, 300),
    dialogue: String(idea.dialogue || '').slice(0, 400),
    onScreenText: String(idea.onScreenText || idea.on_screen_text || '').slice(0, 200),
    cta: String(idea.cta || 'нет').slice(0, 120)
  }));
}

function selectDiverse(ideas, count) {
  const strong = [];
  const weak = [];
  const used = new Set();
  for (const idea of ideas) {
    const key = mechanicKey(idea);
    if (isWeakIdea(idea)) {
      weak.push(idea);
      continue;
    }
    if (used.has(key) && strong.length + weak.length > count) {
      // allow limited duplicates only if short on ideas
      weak.push(idea);
      continue;
    }
    used.add(key);
    strong.push(idea);
  }
  const out = strong.slice();
  for (const idea of weak) {
    if (out.length >= count) break;
    if (!out.find((x) => x.title === idea.title)) out.push(idea);
  }
  return out.slice(0, count);
}

app.post('/api/script-generate', rateLimit('script_gen', 20, 60 * 60 * 1000), lockedFeature(async (req, res) => {
  try {
      const paidUser = authUser(req);
      if (!hasScriptAccess(paidUser)) return res.status(403).json({error:'Subscription required',error_ru:'Генератор сценариев доступен только на Pro и Studio.',code:'PLAN'});
      const gate = gatePaidFeature(paidUser, 'script');
      if (!gate.ok) {
        return res.status(gate.code === 'AUTH' ? 401 : 402).json({
          error: gate.error,
          error_ru: gate.error_ru,
          code: gate.code || 'COINS',
          need: gate.need,
          have: gate.have,
          freeLeft: gate.freeLeft
        });
      }
      const chargeVia = gate.via;

    if (!hasKey()) {
      return res.status(503).json({ error: 'OPENAI_API_KEY missing', error_ru: 'Нет OPENAI_API_KEY' });
    }
    const user = paidUser;
    const body = req.body || {};
    const mode = String(body.mode || 'ideas') === 'script' ? 'script' : 'ideas';
    const language = body.language === 'en' ? 'en' : (body.language === 'uz' ? 'uz' : 'ru');
    const topic = String(body.topic || '').trim().slice(0, 800);
    if (!topic) {
      return res.status(400).json({ error: 'topic required', error_ru: 'Укажите тему или задачу' });
    }
    const audience = String(body.audience || '').trim().slice(0, 200);
    const goal = String(body.goal || '').trim().slice(0, 200);
    const format = String(body.format || '').trim().slice(0, 80);
    const tone = String(body.tone || '').trim().slice(0, 80);
    const duration = Math.min(90, Math.max(5, Number(body.duration) || 20));
    const resources = String(body.resources || '').trim().slice(0, 300);
    const ideaSeed = String(body.idea || '').trim().slice(0, 2000);
    const count = extractIdeaCount(topic, body.count || 6);
    const langName = language === 'en' ? 'English' : (language === 'uz' ? 'Uzbek in Latin script (o‘zbek tili)' : 'Russian');
    const model = process.env.OPENAI_TEXT_MODEL || process.env.OPENAI_VISION_MODEL || 'gpt-4o-mini';

    const productFacts = `CONFIRMED VIRALCLIP FEATURES ONLY:
1) Analyze uploaded short video → timed tips (never claim fixed 20s).
2) Instagram account audit.
3) Generate ideas & full scripts.
FORBIDDEN: creativity test, guaranteed views, fake metrics, invented buttons.`;

    const baseContext = [
      `OUTPUT LANGUAGE: ${langName}`,
      `TOPIC / BRIEF: ${topic}`,
      audience ? `AUDIENCE: ${audience}` : '',
      goal ? `GOAL: ${goal}` : '',
      format ? `PREFERRED FORMAT: ${format}` : 'PREFERRED FORMAT: Auto — pick fitting diverse mechanics',
      tone ? `TONE: ${tone}` : '',
      `TARGET DURATION: ~${duration}s (memes may be shorter)`,
      resources ? `PRODUCTION: ${resources}` : 'PRODUCTION: phone, 1–2 people, 1 room',
      ideaSeed ? `BASE IDEA TO DEVELOP (keep genre & twist):\n${ideaSeed}` : '',
      productFacts
    ].filter(Boolean).join('\n');

    async function chatJson(system, userContent, temperature, maxTokens) {
      const completion = await client().chat.completions.create({
        model,
        temperature,
        max_tokens: maxTokens,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userContent }
        ]
      });
      const raw = completion.choices?.[0]?.message?.content || '{}';
      try { return JSON.parse(raw); }
      catch {
        const m = String(raw).match(/\{[\s\S]*\}/);
        return m ? JSON.parse(m[0]) : {};
      }
    }

    if (mode === 'ideas') {
      const candidateN = Math.min(12, Math.max(count + 3, Math.ceil(count * 1.7)));

      // STAGE A — over-generate concrete candidates
      const stageA = await chatJson(
        SCRIPTWRITER_PROMPT,
        [
          'MODE: IDEAS — STAGE A CANDIDATES',
          `Generate EXACTLY ${candidateN} concrete filmable concepts (not abstract).`,
          'Each idea MUST include: quoted dialogue OR exact on-screen text OR precise physical action.',
          'Different mechanic for each. No repeated open-app-get-result-smile plots.',
          'Ban empty phrases: funny situation, useful tips, unexpected twist, show advantages.',
          baseContext,
          'Return JSON: { "candidates": [ {same fields as ideas} ] } or { "ideas": [...] }',
          'JSON only.'
        ].join('\n'),
        0.9,
        4500
      );

      let candidates = normalizeIdeasPayload(stageA);
      console.log('[script-generate] stageA', candidates.length, 'weak', candidates.filter(isWeakIdea).length);

      // STAGE B — select + rewrite weak slots
      let selected = selectDiverse(candidates, count);
      const need = count - selected.filter((x) => !isWeakIdea(x)).length;

      if (selected.length < count || need > 0 || selected.filter(isWeakIdea).length > 0) {
        const stageB = await chatJson(
          SCRIPTWRITER_PROMPT + '\n\nYou are now the QUALITY EDITOR. Rewrite weak ideas into CONCRETE filmable concepts. Keep strong ones. Output EXACTLY N final ideas.',
          [
            'MODE: IDEAS — STAGE B FINAL SELECTION',
            `Return EXACTLY ${count} final ideas.`,
            'Rewrite any abstract candidate. Keep diverse mechanics.',
            'Every final idea needs filmable hook + concreteAction + specific payoff.',
            'CANDIDATES JSON:',
            JSON.stringify(candidates.slice(0, candidateN)),
            baseContext,
            'Return { "ideas": [ ... exactly N ... ] }',
            'JSON only.'
          ].join('\n'),
          0.55,
          4000
        );
        const refined = normalizeIdeasPayload(stageB);
        if (refined.length) {
          selected = selectDiverse(refined.concat(selected), count);
        }
      }

      // Final pad from candidates if still short
      if (selected.length < count) {
        for (const c of candidates) {
          if (selected.length >= count) break;
          if (!selected.find((x) => x.title === c.title)) selected.push(c);
        }
      }

      selected = selected.slice(0, count).map((x, i) => ({ ...x, id: i + 1 }));
      const weakFinal = selected.filter(isWeakIdea).length;
      console.log('[script-generate] final', selected.length, 'weak', weakFinal);

      if (!selected.length) return res.status(502).json({error:'AI returned no ideas'});
      const updated = publicUser(commitFeatureUse(paidUser.email, 'script', chargeVia) || paidUser);
      return res.json({
        user: updated,
        charged: chargeVia === 'coins' ? COINS_PER_ANALYSIS : 0,
        freeScriptLeft: updated.freeScriptLeft,
        ok: true,
        mode: 'ideas',
        language,
        requestedCount: count,
        quality: { candidates: candidates.length, weakRemaining: weakFinal },
        result: { mode: 'ideas', count: selected.length, ideas: selected },
        engine: model
      });
    }

    // SCRIPT mode — single focused generation
    const scriptParsed = await chatJson(
      SCRIPTWRITER_PROMPT,
      [
        'MODE: SCRIPT — one full shoot-ready script',
        'Keep the given idea genre and central twist. Do not invent a different story.',
        'Scenes with startSec/endSec covering full duration. Exact dialogue. Filmable shots.',
        baseContext,
        'Return script JSON with scenes[]. JSON only.'
      ].join('\n'),
      0.7,
      3200
    );

    if (!scriptParsed.scenes && Array.isArray(scriptParsed.script_table)) {
      scriptParsed.scenes = scriptParsed.script_table.map((row, i) => ({
        startSec: i * 3,
        endSec: (i + 1) * 3,
        shot: row.visual || row.shot || '',
        dialogue: row.audio || row.dialogue || '',
        onScreenText: row.text_on_screen || row.onScreenText || 'нет',
        edit: row.edit || ''
      }));
    }

    if (!Array.isArray(scriptParsed.scenes) || !scriptParsed.scenes.some(scene => scene && (scene.shot || scene.dialogue || scene.onScreenText))) {
      return res.status(502).json({error:'AI returned no script scenes'});
    }
    const updated = publicUser(commitFeatureUse(paidUser.email, 'script', chargeVia) || paidUser);
    res.json({
      user: updated,
      charged: chargeVia === 'coins' ? COINS_PER_ANALYSIS : 0,
      freeScriptLeft: updated.freeScriptLeft,
      ok: true,
      mode: 'script',
      language,
      result: scriptParsed,
      engine: model
    });
  } catch (err) {
    console.error('[script-generate]', err.message);
    res.status(err?.status || 500).json({ error: err.message || 'script failed' });
  }
}));

app.get('/api/admin/users', (req, res) => {
  if (!requireAdmin(req, res)) return;
  const users = readJson('users.json', []);
  const list = users
    .map((u) => ({
      email: u.email,
      name: u.name || '',
      coins: Number(u.coins) || 0,
      plan: u.plan || 'free',
      provider: u.provider || 'password',
      analysesUsed: u.analysesUsed || 0,
      createdAt: u.createdAt || null,
      lastLoginAt: u.lastLoginAt || null,
      isAdmin: isAdminUser(u)
    }))
    .sort((a, b) => String(b.lastLoginAt || b.createdAt || '').localeCompare(String(a.lastLoginAt || a.createdAt || '')));
  
  res.json({ ok: true, total: list.length, users: list });
});

app.post('/api/admin/grant-coins', rateLimit('admin', 30, 60 * 1000), (req, res) => {
  if (!requireAdmin(req, res)) return;
  const email = String((req.body && req.body.email) || '').trim().toLowerCase();
  let coins = Number(req.body && req.body.coins);
  if (!email || !Number.isFinite(coins)) {
    return res.status(400).json({ error: 'email and coins required' });
  }
  coins = Math.floor(coins);
  if (coins === 0) {
    return res.status(400).json({ error: 'coins cannot be 0' });
  }
  const users = readJson('users.json', []);
  const user = users.find((u) => String(u.email || '').toLowerCase() === email);
  if (!user) {
    return res.status(404).json({ error: 'User not found', error_ru: 'Пользователь не найден' });
  }
  const updated = updateUser(email, (u) => {
    u.coins = Math.max(0, (Number(u.coins) || 0) + coins);
  });
  res.json({
    ok: true,
    user: publicUser(updated),
    message: (coins > 0 ? '+' : '') + coins + ' coins → ' + email
  });
});

app.get('/api/auth/config', (req, res) => {
  res.json({
    googleClientId: String(process.env.GOOGLE_CLIENT_ID || '').trim() || null,
    freeMode: String(process.env.FREE_MODE || '1') !== '0'
  });
});


app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  const index = path.join(publicDir, 'index.html');
  if (fs.existsSync(index)) res.sendFile(index);
  else res.status(404).send('Frontend not found');
});


// ----- Studio workspace: validated strategy and downloadable AI artwork -----
function studioAccount(req,res,cost) {
  const user=authUser(req);
  if(!user){res.status(401).json({error:'Login required', error_ru:'Войдите в аккаунт',code:'AUTH'});return null;}
  if(!hasStudioAccess(user)){res.status(403).json({error:'Studio plan required',error_ru:'Требуется активная подписка Studio ($24).',code:'STUDIO'});return null;}
  if(!isAdminUser(user) && (Number(user.coins)||0)<cost){
    res.status(402).json({error:'Not enough coins',error_ru:'Недостаточно монет: нужно '+cost+'.',code:'COINS',need:cost,have:Number(user.coins)||0});return null;
  }
  return user;
}
function finishStudio(user,cost,field){
  const updated=updateUser(user.email,u=>{
    if(!isAdminUser(u)){
      if(!hasStudioAccess(u)||(Number(u.coins)||0)<cost)throw new Error('Balance or plan changed during generation');
      u.coins=Number(u.coins)-cost;
    }
    u[field]=(Number(u[field])||0)+1;
  });
  if(!updated)throw new Error('Account unavailable');
  return {user:publicUser(updated),charged:isAdminUser(updated)?0:cost};
}
// Localized, actionable explanations with a non-sensitive error code.
const COVER_ERRORS={
 AI_ORG_VERIFY:['OpenAI requires organization verification for the image model.','OpenAI требует подтвердить организацию для генерации изображений.','OpenAI rasm yaratish uchun tashkilotni tasdiqlashni talab qilmoqda.'],
 AI_QUOTA:['The OpenAI API balance or usage limit is exhausted. Check API billing.','Закончился баланс или лимит OpenAI API. Проверьте раздел Billing в OpenAI Platform.','OpenAI API balansi yoki limiti tugagan. Billing bo‘limini tekshiring.'],
 AI_KEY:['The OpenAI API key was rejected. Check the server configuration.','OpenAI отклонил API-ключ. Проверьте настройки сервера.','OpenAI API kalitini rad etdi. Server sozlamalarini tekshiring.'],
 AI_MODEL_ACCESS:['The OpenAI project has no access to the selected image model.','У проекта OpenAI нет доступа к выбранной модели изображений. Проверьте доступ к модели.','OpenAI loyihasi tanlangan rasm modeliga kira olmaydi. Modelga ruxsatni tekshiring.'],
 AI_MODEL_CONFIG:['The configured image model is incompatible. Select a GPT Image model.','Настроенная модель изображений несовместима. Выберите подходящую модель GPT Image.','Sozlangan rasm modeli mos emas. GPT Image modelini tanlang.'],
 AI_CONTENT:['OpenAI could not generate this content. Try another topic or reference.','OpenAI не смог создать изображение по этому запросу. Попробуйте другую тему или референс.','OpenAI ushbu so‘rov bo‘yicha rasm yarata olmadi. Boshqa mavzu yoki namuna yozing.'],
 AI_RATE_LIMIT:['OpenAI image request limit reached. Wait and try again.','Достигнут лимит запросов OpenAI. Подождите и попробуйте снова.','OpenAI so‘rovlari limiti tugadi. Kutib, qayta urinib ko‘ring.'],
 AI_INVALID_REQUEST:['OpenAI rejected the image request parameters. Contact support with the error code.','OpenAI отклонил параметры запроса к модели изображений. Передайте код ошибки в поддержку.','OpenAI rasm so‘rovi parametrlarini rad etdi. Xato kodini yordam xizmatiga yuboring.'],
 AI_TIMEOUT:['OpenAI did not return the image in time. Try again later.','OpenAI не успел вернуть изображение. Попробуйте позже.','OpenAI rasmni o‘z vaqtida qaytarmadi. Keyinroq urinib ko‘ring.'],
 AI_NETWORK:['The server could not connect to OpenAI. Try again later.','Сервер не смог подключиться к OpenAI. Попробуйте позже.','Server OpenAI xizmatiga ulana olmadi. Keyinroq urinib ko‘ring.'],
 AI_PROVIDER_DOWN:['OpenAI image generation is temporarily unavailable.','Сервис изображений OpenAI временно недоступен.','OpenAI rasm xizmati vaqtincha ishlamayapti.'],
 AI_BAD_RESPONSE:['OpenAI returned an incomplete or invalid image.','OpenAI вернул неполное или повреждённое изображение.','OpenAI to‘liq bo‘lmagan yoki buzilgan rasm qaytardi.'],
 AI_UNAVAILABLE:['OpenAI could not complete the image.','OpenAI не смог завершить генерацию изображения.','OpenAI rasm yaratishni yakunlay olmadi.']
};
function studioError(res,err,kind){
  const status=err.status===400?400:err.status===429?429:502;
  const reason=kind==='cover'&&Object.hasOwn(COVER_ERRORS,err.code)?err.code:null;
  if(reason){
    // Provider metadata only; never log credentials, prompts, response bodies or raw error text.
    console.error('[studio-cover]',reason,JSON.stringify({status:err.providerStatus,code:err.providerCode,type:err.providerType,param:err.providerParam,requestId:err.requestId,model:err.model}));
    const [en,ru,uz]=COVER_ERRORS[reason];
    return res.status(status).json({code:reason,error:en+' No coins were charged. ['+reason+']',error_ru:ru+' Монеты не списаны. ['+reason+']',error_uz:uz+' Tanga yechilmadi. ['+reason+']'});
  }
  console.error('[studio-'+kind+']',kind==='cover'?'unexpected cover failure':String(err.message||'error').slice(0,240),err.providerStatus?'provider HTTP '+err.providerStatus:'');
  const message=status===400?String(err.message):'AI generation failed. No coins were charged.';
  res.status(status).json({error:message,error_ru:status===400?message:'Генерация не завершилась. Монеты не списаны.',error_uz:status===400?'So‘rov ma’lumotlari noto‘g‘ri.':'Yaratish yakunlanmadi. Tanga yechilmadi.'});
}
app.post('/api/smm-plan', rateLimit('smm_plan',8,60*60*1000),lockedFeature(async(req,res)=>{
  try{
    const inputs=studioService.parseBrief(req.body||{});
    const cost=studioService.PLAN_COSTS[inputs.days];
    const user=studioAccount(req,res,cost);if(!user)return;
    if(!hasKey())return res.status(503).json({error:'AI service not configured',error_ru:'AI-сервис не настроен'});
    const plan=await studioService.buildStrategy(client(),inputs,process.env.OPENAI_SMM_MODEL||process.env.OPENAI_MODEL||'gpt-4o-mini');
    const result=finishStudio(user,cost,'smmPlansUsed');
    res.json({ok:true,plan,days:inputs.days,...result});
  }catch(err){studioError(res,err,'strategy')}
}));
app.post('/api/smm-cover',rateLimit('smm_cover',8,60*60*1000),lockedFeature(async(req,res)=>{
  try {
    const user=studioAccount(req,res,studioService.COVER_COST);if(!user)return;
    const input=studioService.parseCover(req.body||{});
    if(!hasKey())return studioError(res,{code:'AI_KEY'},'cover');
    const image=await studioService.generateCover(fetch,OPENAI_API_KEY,input,{
      model:process.env.OPENAI_IMAGE_MODEL||'gpt-image-1',
      quality:['low','medium','high'].includes(process.env.OPENAI_IMAGE_QUALITY)?process.env.OPENAI_IMAGE_QUALITY:'medium'
    });
    const result=finishStudio(user,studioService.COVER_COST,'coversUsed');
    res.json({ok:true,image, ...result});
  }catch(err){studioError(res,err,'cover')}
}));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`ViralClip http://localhost:${PORT} (also LAN via your PC IP)`);
  if (!process.env.TOKEN_SECRET || process.env.TOKEN_SECRET === 'viralclip-dev-secret') {
    console.warn('SECURITY: set a strong TOKEN_SECRET in Environment (Render) — do not use default');
  }
  console.log('Admin emails:', adminEmails().join(', ') || '(none)');
  console.log('[admin] '+(adminSigningReady()?'verified Google sign-in required':'set a strong TOKEN_SECRET (32+ characters) before administrator sign-in'));

  console.log('[paddle] '+paddle.mode+' — '+(paddle.configured?'credentials present; checkout still requires API validation':paddle.configurationIssues.join('; ')));

  console.log(
    hasKey()
      ? 'OpenAI key: configured'
      : 'OpenAI key: MISSING — set OPENAI_API_KEY in .env'
  );
  console.log(
    `Limits: STT ${LIMIT_TRANSCRIBE_PER_HOUR}/h, AI ${LIMIT_ANALYZE_PER_HOUR}/h, ${LIMIT_ANALYZE_PER_DAY}/day`
  );
});
