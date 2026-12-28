#!/usr/bin/env node
/**
 * Standalone Mock Team 2 Live Server (Zero external dependencies)
 * ───────────────────────────────────────────────────────────────
 * Simulates Team 2's live WebSocket + steering endpoints locally while
 * transparently proxying all other REST endpoints (Auth, Patients, Characters,
 * Session creation) to the real Team 2 Railway backend.
 *
 * Usage:
 *   npm run mock:live
 *
 * Then set in .env.local (local dev only):
 *   VITE_API_BASE_URL=http://localhost:8085
 *   VITE_WS_BASE_URL=ws://localhost:8085
 */

import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.MOCK_TEAM2_PORT || 8085);
const UPSTREAM_API = (
  process.env.UPSTREAM_TEAM2_URL ||
  'https://team2-core-data-service-production.up.railway.app'
).replace(/\/+$/, '');

const WS_MAGIC_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const AUTH_TIMEOUT_MS = 5_000;
const DIALOGUE_INTERVAL_MS = 4_500;

// Canonical 10 lowercase Team 2 animation triggers:
// idle, listen, think, wave, talk_warm, talk_happy, talk_curious, talk_calm, clap, hug_gesture
// 40 messages × 4.5s ≈ 180s (~3 minutes of live therapy dialogue)
const SCRIPTED_DIALOGUE = [
  // Exchange 1 — Warm opening
  {
    speaker: 'CHARACTER',
    content: 'היי! איזה כיף לראות אותך היום. איך עבר עליך הבוקר?',
    animationTriggerId: 'wave',
  },
  {
    speaker: 'CHILD',
    content: 'היי... האמת שהיה לי בוקר קצת מוזר וקשה.',
    animationTriggerId: null,
  },
  // Exchange 2 — Inviting to share
  {
    speaker: 'CHARACTER',
    content: 'תודה שאתה משתף אותי בכנות. רוצה לספר לי מה הפך את הבוקר לקשה?',
    animationTriggerId: 'talk_warm',
  },
  {
    speaker: 'CHILD',
    content: 'כשהגעתי לכיתה החבר הכי טוב שלי לא התייחס אליי בכלל, אפילו לא אמר לי בוקר טוב.',
    animationTriggerId: null,
  },
  // Exchange 3 — Exploring thoughts
  {
    speaker: 'CHARACTER',
    content: 'וואו, זה בטח ממש הפתיע ולא היה נעים. מה עבר לך בראש באותו רגע?',
    animationTriggerId: 'talk_curious',
  },
  {
    speaker: 'CHILD',
    content: 'ישר חשבתי שהוא כועס עליי בגלל מה שקרה אתמול.',
    animationTriggerId: null,
  },
  // Exchange 4 — Understanding context
  {
    speaker: 'CHARACTER',
    content: 'אני מקשיב לך. מה קרה אתמול שגרם לך לחשוב שהוא כועס?',
    animationTriggerId: 'listen',
  },
  {
    speaker: 'CHILD',
    content: 'שיחקנו כדורגל בהפסקה ורבנו על מי יהיה בשער. בסוף התעצבנתי והלכתי משם.',
    animationTriggerId: null,
  },
  // Exchange 5 — Validating emotion
  {
    speaker: 'CHARACTER',
    content: 'אני מבין לגמרי למה זה נשאר אצלך בראש עד הבוקר. כשזה קרה היום בכיתה, מה הרגשת?',
    animationTriggerId: 'talk_warm',
  },
  {
    speaker: 'CHILD',
    content: 'הרגשתי קצת עצוב וקצת בודד, כאילו כולם משחקים ואני בחוץ.',
    animationTriggerId: null,
  },
  // Exchange 6 — Body awareness
  {
    speaker: 'CHARACTER',
    content: 'ואיפה בגוף הרגשת את התחושה הזאת בזמן השיעור?',
    animationTriggerId: 'talk_curious',
  },
  {
    speaker: 'CHILD',
    content: 'הרגשתי כזה קשר חזק בבטן, והכתפיים שלי היו ממש תפוסות.',
    animationTriggerId: null,
  },
  // Exchange 7 — Somatic grounding / breathing
  {
    speaker: 'CHARACTER',
    content: 'אתה ממש שם לב לגוף שלך, וזה כוח חשוב. בוא ניקח יחד נשימה איטית ועמוקה כדי לשחרר קצת את הקשר בבטן.',
    animationTriggerId: 'talk_calm',
  },
  {
    speaker: 'CHILD',
    content: 'אוקיי... *שואף עמוק ונושף לאט*... זה באמת קצת מרגיע.',
    animationTriggerId: null,
  },
  // Exchange 8 — Second breath & check-in
  {
    speaker: 'CHARACTER',
    content: 'מעולה. בוא נעשה עוד נשימה אחת שקטה ונשחרר גם את הכתפיים למטה. איך מרגיש הקשר בבטן עכשיו?',
    animationTriggerId: 'idle',
  },
  {
    speaker: 'CHILD',
    content: 'עכשיו הוא יותר קטן, כבר לא לוחץ כמו קודם.',
    animationTriggerId: null,
  },
  // Exchange 9 — Cognitive reframing
  {
    speaker: 'CHARACTER',
    content: 'כל הכבוד! בוא נחשוב יחד כמו בלשים — יכול להיות שיש עוד סיבה שהוא לא דיבר איתך בבוקר חוץ מכעס?',
    animationTriggerId: 'think',
  },
  {
    speaker: 'CHILD',
    content: 'אולי... אולי הוא היה עייף, או שגם הוא הרגיש קצת נבוך בגלל הריב מאתמול.',
    animationTriggerId: null,
  },
  // Exchange 10 — Praising flexible thinking
  {
    speaker: 'CHARACTER',
    content: 'איזו מחשבה חכמה! לפעמים גם חברים מרגישים נבוכים ופשוט לא יודעים איך להתחיל לדבר מחדש.',
    animationTriggerId: 'clap',
  },
  {
    speaker: 'CHILD',
    content: 'כן, האמת שגם אני לא ידעתי מה להגיד לו כשהסתכלתי עליו.',
    animationTriggerId: null,
  },
  // Exchange 11 — Checking empathy
  {
    speaker: 'CHARACTER',
    content: 'אם היית במקומו היום בבוקר, מה נראה לך שהיית רוצה שהחבר שלך יעשה?',
    animationTriggerId: 'talk_curious',
  },
  {
    speaker: 'CHILD',
    content: 'הייתי שמח אם הוא פשוט היה בא ומדבר איתי רגיל, בלי לכעוס.',
    animationTriggerId: null,
  },
  // Exchange 12 — Practicing an opening line
  {
    speaker: 'CHARACTER',
    content: 'רעיון נהדר! איזה משפט קטן ופשוט תוכל להגיד לו בהפסקה כדי לשבור את הקרח?',
    animationTriggerId: 'talk_warm',
  },
  {
    speaker: 'CHILD',
    content: 'אולי: "היי, סליחה שהלכתי אתמול, בא לך לשחק היום כדורגל?"',
    animationTriggerId: null,
  },
  // Exchange 13 — Reinforcing courage
  {
    speaker: 'CHARACTER',
    content: 'וואו, זה משפט אמיץ, מכבד וברור! איך זה מרגיש להגיד אותו בקול רם?',
    animationTriggerId: 'talk_happy',
  },
  {
    speaker: 'CHILD',
    content: 'קצת מביך בהתחלה, אבל גם הרבה יותר טוב מלהישאר לבד.',
    animationTriggerId: null,
  },
  // Exchange 14 — Planning Plan B
  {
    speaker: 'CHARACTER',
    content: 'אני ממש גאה בך. ובוא נתכונן גם למקרה שהוא עדיין יצטרך קצת זמן — מה תהיה תוכנית ב\' שלך?',
    animationTriggerId: 'think',
  },
  {
    speaker: 'CHILD',
    content: 'אם הוא עדיין לא ירצה לשחק, אני אלך לשחק לגו או כדורסל עם נועם ואנסה שוב מחר.',
    animationTriggerId: null,
  },
  // Exchange 15 — Celebrating Plan B
  {
    speaker: 'CHARACTER',
    content: 'תוכנית ב\' אלופה! זה מראה שיש לך אפשרויות ואתה לא תקוע במצב אחד.',
    animationTriggerId: 'clap',
  },
  {
    speaker: 'CHILD',
    content: 'כן, זה באמת מרגיע לדעת שיש לי מה לעשות בכל מקרה.',
    animationTriggerId: null,
  },
  // Exchange 16 — Emotional scale check
  {
    speaker: 'CHARACTER',
    content: 'אם בתחילת השיחה שלנו הלחץ בבטן היה בערך 8 מתוך 10, איפה הוא נמצא עכשיו?',
    animationTriggerId: 'listen',
  },
  {
    speaker: 'CHILD',
    content: 'עכשיו זה בערך 3... אולי אפילו 2.',
    animationTriggerId: null,
  },
  // Exchange 17 — Reflection on tools
  {
    speaker: 'CHARACTER',
    content: 'מ-8 ל-2 זו ירידה מדהימה שעשית לגמרי בעצמך! מה עזר לך הכי הרבה בשיחה היום?',
    animationTriggerId: 'talk_happy',
  },
  {
    speaker: 'CHILD',
    content: 'הנשימה העמוקה, וגם שחשבתי שאולי הוא פשוט נבוך ולא כועס עליי.',
    animationTriggerId: null,
  },
  // Exchange 18 — Creative / fun reward
  {
    speaker: 'CHARACTER',
    content: 'זכרת גם את הכלי בגוף וגם את הכלי במחשבה! מה בא לך לעשות היום אחר הצהריים כדי לשמח את עצמך?',
    animationTriggerId: 'talk_warm',
  },
  {
    speaker: 'CHILD',
    content: 'בא לי לבנות חללית חדשה בלגו ולצייר מגרש כדורגל גדול.',
    animationTriggerId: null,
  },
  // Exchange 19 — Strength mantra
  {
    speaker: 'CHARACTER',
    content: 'נשמע כיף ממש! לפני שנסיים, איזה משפט כוח קטן תרצה לקחת איתך למחר בבוקר?',
    animationTriggerId: 'talk_calm',
  },
  {
    speaker: 'CHILD',
    content: 'שאני אמיץ, שאני יכול לנשום כשאני לחוץ, ושהכל יכול להסתדר.',
    animationTriggerId: null,
  },
  // Exchange 20 — Warm closing
  {
    speaker: 'CHARACTER',
    content: 'משפט כוח מושלם! שולח לך חיבוק גדול על האומץ והכנות שלך היום.',
    animationTriggerId: 'hug_gesture',
  },
  {
    speaker: 'CHILD',
    content: 'תודה! אני מרגיש הרבה יותר טוב עכשיו, נתראה במפגש הבא!',
    animationTriggerId: null,
  },
];

// ── Per-session in-memory state ───────────────────────────────────────────
/** @type {Map<string, { nextSeq: number, scriptIndex: number, transcript: any[], clients: Set<any>, ended: boolean, timer: NodeJS.Timeout | null }>} */
const sessions = new Map();

function getOrCreateSession(sessionId) {
  let state = sessions.get(sessionId);
  if (!state) {
    state = {
      nextSeq: 1,
      scriptIndex: 0,
      transcript: [],
      clients: new Set(),
      ended: false,
      timer: null,
    };
    sessions.set(sessionId, state);
  }
  return state;
}

// ── RFC 6455 WebSocket Frame Helpers ──────────────────────────────────────
function sendWsJson(socket, payload) {
  if (socket.destroyed || !socket.writable) return;
  const jsonBuf = Buffer.from(JSON.stringify(payload), 'utf8');
  const len = jsonBuf.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81; // FIN + text frame
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  socket.write(Buffer.concat([header, jsonBuf]));
}

function sendWsClose(socket, code = 1000) {
  if (socket.destroyed || !socket.writable) return;
  const buf = Buffer.alloc(4);
  buf[0] = 0x88; // FIN + close frame
  buf[1] = 2;
  buf.writeUInt16BE(code, 2);
  socket.write(buf);
  socket.end();
}

function parseWsFrames(buffer) {
  const messages = [];
  let offset = 0;

  while (offset + 2 <= buffer.length) {
    const firstByte = buffer[offset];
    const secondByte = buffer[offset + 1];
    const opcode = firstByte & 0x0f;
    const isMasked = (secondByte & 0x80) !== 0;
    let payloadLen = secondByte & 0x7f;
    let headerLen = 2;

    if (payloadLen === 126) {
      if (offset + 4 > buffer.length) break;
      payloadLen = buffer.readUInt16BE(offset + 2);
      headerLen = 4;
    } else if (payloadLen === 127) {
      if (offset + 10 > buffer.length) break;
      payloadLen = Number(buffer.readBigUInt64BE(offset + 2));
      headerLen = 10;
    }

    const maskLen = isMasked ? 4 : 0;
    const frameLen = headerLen + maskLen + payloadLen;
    if (offset + frameLen > buffer.length) break;

    const payloadStart = offset + headerLen + maskLen;
    const payload = Buffer.alloc(payloadLen);
    if (isMasked) {
      const maskKey = buffer.subarray(offset + headerLen, offset + headerLen + 4);
      for (let i = 0; i < payloadLen; i += 1) {
        payload[i] = buffer[payloadStart + i] ^ maskKey[i % 4];
      }
    } else {
      buffer.copy(payload, 0, payloadStart, payloadStart + payloadLen);
    }

    messages.push({ opcode, payload });
    offset += frameLen;
  }

  return { messages, remaining: buffer.subarray(offset) };
}

// ── Transcript Broadcast & Dynamic Bot Steering ───────────────────────────
function appendAndBroadcast(sessionId, speaker, content, animationTriggerId = null, ttsDirectives = null) {
  const state = getOrCreateSession(sessionId);
  const entry = {
    sequenceNumber: state.nextSeq++,
    timestamp: new Date().toISOString(),
    speaker,
    content,
    ttsDirectives,
    animationTriggerId,
  };
  state.transcript.push(entry);

  const frame = { type: 'TRANSCRIPT_ENTRY', data: entry };
  for (const client of state.clients) {
    if (client.authenticated) {
      sendWsJson(client.socket, frame);
    }
  }
  return entry;
}

function buildBotSteeringResponse(instruction) {
  const lower = instruction.toLowerCase();

  if (lower.includes('נשימ') || lower.includes('רגיע') || lower.includes('להרגיע') || lower.includes('שקט')) {
    return {
      animationTriggerId: 'talk_calm',
      characterReply: 'בוא נעצור לרגע קטן ונעשה יחד תרגיל נשימה רגוע — שאיפה איטית דרך האף, ונשיפה ארוכה. איך הגוף מרגיש עכשיו?',
      childReply: 'עכשיו הלב שלי דופק קצת יותר לאט, זה מרגיש רגוע יותר.',
    };
  }
  if (lower.includes('חיבוק') || lower.includes('חום') || lower.includes('לנחם')) {
    return {
      animationTriggerId: 'hug_gesture',
      characterReply: 'אני כאן איתך ושולח לך חיבוק חם וגדול. לגמרי מותר להרגיש ככה, ואנחנו עוברים את זה יחד.',
      childReply: 'תודה... זה ממש נעים לשמוע שאתה איתי.',
    };
  }
  if (lower.includes('עודד') || lower.includes('מחמא') || lower.includes('גאה') || lower.includes('כל הכבוד') || lower.includes('חזק')) {
    return {
      animationTriggerId: 'clap',
      characterReply: 'אני רוצה לעצור ולהגיד לך כל הכבוד ענק! אתה מתמודד עם זה בכנות ובאומץ מדהימים.',
      childReply: 'וואו, תודה! זה גורם לי להרגיש יותר בטוח בעצמי.',
    };
  }
  if (lower.includes('שאל') || lower.includes('חקור') || lower.includes('סקרנ') || lower.includes('להעמיק')) {
    return {
      animationTriggerId: 'talk_curious',
      characterReply: `מעניין אותי לשמוע ממך עוד קצת — אם היינו מסתכלים על זה מקרוב (${instruction}), מה הדבר הראשון שעולה לך?`,
      childReply: 'הממ... כשאני חושב על זה ככה, אולי זה באמת לא היה כזה מפחיד כמו שדמיינתי.',
    };
  }
  if (lower.includes('משחק') || lower.includes('הומור') || lower.includes('צחוק') || lower.includes('שמח')) {
    return {
      animationTriggerId: 'talk_happy',
      characterReply: 'בוא נהפוך את זה רגע למשחק דמיון קליל! אם היינו גיבורי-על שפותרים את המצב הזה, איזה כוח-על היית בוחר?',
      childReply: 'חחח הייתי בוחר כוח של אומץ ושל להצחיק חברים!',
    };
  }

  return {
    animationTriggerId: 'talk_warm',
    characterReply: `בוא ננסה כיוון חדש ורך יותר בשיחה שלנו (בהתאם להנחיה: "${instruction}") — איך זה מרגיש לך כשאנחנו מדברים על זה ככה?`,
    childReply: 'זה מרגיש לי יותר קל לדבר על זה ככה, תודה ששאלת.',
  };
}

function ensureSessionDialogueStream(sessionId) {
  const state = getOrCreateSession(sessionId);
  if (state.ended || state.timer) return;

  const tick = () => {
    if (state.ended || state.clients.size === 0) {
      state.timer = null;
      return;
    }
    if (state.scriptIndex >= SCRIPTED_DIALOGUE.length) {
      state.timer = null;
      return;
    }

    const step = SCRIPTED_DIALOGUE[state.scriptIndex++];
    appendAndBroadcast(sessionId, step.speaker, step.content, step.animationTriggerId);
    console.log(`💬 [WS -> CLIENT] session=${sessionId} seq=${state.nextSeq - 1} ${step.speaker}${step.animationTriggerId ? ` (${step.animationTriggerId})` : ''}`);

    if (state.scriptIndex < SCRIPTED_DIALOGUE.length && !state.ended) {
      state.timer = setTimeout(tick, DIALOGUE_INTERVAL_MS);
    } else {
      state.timer = null;
    }
  };

  state.timer = setTimeout(tick, 1_200);
}

// ── HTTP Server & Transparent Proxy ───────────────────────────────────────
function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept');
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function proxyToUpstream(req, res, rawBody) {
  const targetUrl = `${UPSTREAM_API}${req.url}`;
  const headers = {};
  if (req.headers.authorization) headers.Authorization = req.headers.authorization;
  if (req.headers['content-type']) headers['Content-Type'] = req.headers['content-type'];
  if (req.headers.accept) headers.Accept = req.headers.accept;

  const init = {
    method: req.method,
    headers,
    ...(req.method !== 'GET' && req.method !== 'HEAD' && rawBody.length > 0 ? { body: rawBody } : {}),
  };

  try {
    const upstreamRes = await fetch(targetUrl, init);
    const respBuf = Buffer.from(await upstreamRes.arrayBuffer());
    setCorsHeaders(res);
    res.statusCode = upstreamRes.status;
    const contentType = upstreamRes.headers.get('content-type');
    if (contentType) res.setHeader('Content-Type', contentType);
    res.end(respBuf);
  } catch (err) {
    setCorsHeaders(res);
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Upstream Team 2 proxy error', details: String(err) }));
  }
}

const server = http.createServer(async (req, res) => {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  const urlObj = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = urlObj.pathname;
  const rawBody = await readRequestBody(req);

  // 1. Intercept POST /api/v1/sessions/{sessionId}/steering
  const steeringMatch = pathname.match(/^\/api\/v1\/sessions\/([^/]+)\/steering$/);
  if (req.method === 'POST' && steeringMatch) {
    const sessionId = decodeURIComponent(steeringMatch[1]);
    let instruction = '';
    try {
      const parsed = JSON.parse(rawBody.toString('utf8'));
      instruction = typeof parsed.instruction === 'string' ? parsed.instruction.trim() : '';
    } catch {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Invalid JSON body' }));
      return;
    }

    if (!instruction) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'instruction is required' }));
      return;
    }

    console.log(`\n🎯 [BOT RECEIVED STEERING] session=${sessionId}`);
    console.log(`   instruction: "${instruction}"`);

    const state = getOrCreateSession(sessionId);
    const steeringEntry = appendAndBroadcast(sessionId, 'THERAPIST_STEERING', instruction);

    // Trigger adaptive bot response + child reaction over WS
    const reaction = buildBotSteeringResponse(instruction);
    setTimeout(() => {
      if (state.ended) return;
      appendAndBroadcast(
        sessionId,
        'CHARACTER',
        reaction.characterReply,
        reaction.animationTriggerId,
      );
      console.log(`🤖 [BOT ADAPTED REPLY] session=${sessionId} anim=${reaction.animationTriggerId}`);

      setTimeout(() => {
        if (state.ended) return;
        appendAndBroadcast(sessionId, 'CHILD', reaction.childReply, null);
      }, 2_200);
    }, 1_100);

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ status: 'ACCEPTED', sessionId, entry: steeringEntry }));
    return;
  }

  // 2. Intercept POST /api/v1/sessions/{sessionId}/end
  const endMatch = pathname.match(/^\/api\/v1\/sessions\/([^/]+)\/end$/);
  if (req.method === 'POST' && endMatch) {
    const sessionId = decodeURIComponent(endMatch[1]);
    const state = getOrCreateSession(sessionId);
    state.ended = true;
    if (state.timer) {
      clearTimeout(state.timer);
      state.timer = null;
    }

    console.log(`🛑 [SESSION ENDED] session=${sessionId}`);
    for (const client of state.clients) {
      if (client.authenticated) {
        sendWsJson(client.socket, { type: 'SESSION_ENDED', sessionId });
      }
      sendWsClose(client.socket, 1000);
    }
    state.clients.clear();

    // Forward to real Team 2 if possible; fallback to clean mock COMPLETED response
    try {
      const upstreamRes = await fetch(`${UPSTREAM_API}${req.url}`, {
        method: 'POST',
        headers: {
          ...(req.headers.authorization ? { Authorization: req.headers.authorization } : {}),
          'Content-Type': 'application/json',
        },
      });
      if (upstreamRes.ok) {
        const respBuf = Buffer.from(await upstreamRes.arrayBuffer());
        res.statusCode = upstreamRes.status;
        res.setHeader('Content-Type', 'application/json');
        res.end(respBuf);
        return;
      }
    } catch {
      // Fallback to local mock response below
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        id: sessionId,
        status: 'COMPLETED',
        endedAt: new Date().toISOString(),
      }),
    );
    return;
  }

  // 3. Health check
  if (req.method === 'GET' && pathname === '/health') {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ ok: true, mode: 'mock-team2-live', upstream: UPSTREAM_API }));
    return;
  }

  // 4. Proxy everything else (Auth, Patients, Characters, Sessions CRUD) to real Team 2
  await proxyToUpstream(req, res, rawBody);
});

// ── WebSocket Upgrade Handler (/ws/sessions/{sessionId}) ──────────────────
server.on('upgrade', (req, socket) => {
  const urlObj = new URL(req.url || '/', `http://localhost:${PORT}`);
  const match = urlObj.pathname.match(/^\/ws\/sessions\/([^/]+)$/);
  const wsKey = req.headers['sec-websocket-key'];

  if (!match || !wsKey) {
    socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
    socket.destroy();
    return;
  }

  const sessionId = decodeURIComponent(match[1]);
  const acceptKey = crypto
    .createHash('sha1')
    .update(wsKey + WS_MAGIC_GUID)
    .digest('base64');

  socket.write(
    [
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${acceptKey}`,
      '\r\n',
    ].join('\r\n'),
  );

  const state = getOrCreateSession(sessionId);
  const client = { socket, authenticated: false };
  state.clients.add(client);

  console.log(`🔌 [WS CONNECTED] session=${sessionId} (waiting up to 5s for AUTH...)`);

  const authTimer = setTimeout(() => {
    if (!client.authenticated) {
      console.log(`❌ [WS AUTH TIMEOUT] session=${sessionId}`);
      sendWsJson(socket, { type: 'AUTH_ERROR', message: 'AUTH timeout (5s exceeded)' });
      sendWsClose(socket, 4001);
    }
  }, AUTH_TIMEOUT_MS);

  let rxBuffer = Buffer.alloc(0);

  socket.on('data', (chunk) => {
    rxBuffer = Buffer.concat([rxBuffer, chunk]);
    const { messages, remaining } = parseWsFrames(rxBuffer);
    rxBuffer = remaining;

    for (const { opcode, payload } of messages) {
      if (opcode === 0x08) {
        // Close frame
        socket.end();
        return;
      }
      if (opcode !== 0x01) continue; // Text frame only

      let parsed;
      try {
        parsed = JSON.parse(payload.toString('utf8'));
      } catch {
        continue;
      }

      if (parsed.type === 'AUTH') {
        clearTimeout(authTimer);
        if (typeof parsed.token !== 'string' || !parsed.token.trim()) {
          sendWsJson(socket, { type: 'AUTH_ERROR', message: 'Missing JWT token' });
          sendWsClose(socket, 4001);
          return;
        }
        client.authenticated = true;
        console.log(`✅ [WS AUTH_OK] session=${sessionId}`);
        sendWsJson(socket, { type: 'AUTH_OK', sessionId });

        // Immediately replay existing transcript backlog
        for (const entry of state.transcript) {
          sendWsJson(socket, { type: 'TRANSCRIPT_ENTRY', data: entry });
        }

        if (state.ended) {
          sendWsJson(socket, { type: 'SESSION_ENDED', sessionId });
          sendWsClose(socket, 1000);
          return;
        }

        ensureSessionDialogueStream(sessionId);
      } else if (parsed.type === 'PING') {
        sendWsJson(socket, { type: 'PONG' });
      }
    }
  });

  socket.on('close', () => {
    clearTimeout(authTimer);
    state.clients.delete(client);
    if (state.clients.size === 0 && state.timer) {
      clearTimeout(state.timer);
      state.timer = null;
    }
    console.log(`🔌 [WS CLOSED] session=${sessionId}`);
  });

  socket.on('error', () => {
    clearTimeout(authTimer);
    state.clients.delete(client);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('═══════════════════════════════════════════════════════════════');
  console.log(`🚀 Mock Team 2 Live Server listening on http://localhost:${PORT}`);
  console.log(`   WS Endpoint:    ws://localhost:${PORT}/ws/sessions/{sessionId}`);
  console.log(`   Steering REST:  POST http://localhost:${PORT}/api/v1/sessions/{sessionId}/steering`);
  console.log(`   Upstream Proxy: ${UPSTREAM_API}`);
  console.log('═══════════════════════════════════════════════════════════════');
});
