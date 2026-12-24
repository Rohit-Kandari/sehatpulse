/* SehatPulse – Dr. Pulse AI (Live Multi-Turn Health & Nutrition Assistant)
   - Uses the configured OpenAI-compatible provider or Gemini endpoint.
   - Clearly surfaces rate-limit / quota status when HTTP 429 occurs.
   - Reads client-side API keys only from config.js when applicable. */

window.SehatAssistant = (function () {
  'use strict';

  var GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent';

  var localHistory = [];

  // Remove keys saved by the retired in-page key input.
  try { localStorage.removeItem('sehatpulse_gemini_key'); } catch (e) {}

  function getConfigModel() {
    return (window.SEHAT_CONFIG && window.SEHAT_CONFIG.MODEL) || 'openrouter/auto';
  }

  function getProvider() {
    return (window.SEHAT_CONFIG && window.SEHAT_CONFIG.PROVIDER) || 'openrouter';
  }

  function isOpenRouter() {
    return getProvider() === 'openrouter';
  }

  function isFreeLLM() {
    return getProvider() === 'freellm';
  }

  function getKeySource() {
    if (isOpenRouter()) {
      return { key: 'server-managed', from: 'vercel-env' };
    }
    var config = window.SEHAT_CONFIG || {};
    var cfgKey = (isFreeLLM() ? config.API_KEY || '' : config.GEMINI_API_KEY || '').trim();
    if (cfgKey) return { key: cfgKey, from: 'config.js' };
    return { key: '', from: 'none' };
  }

  function getApiKey() {
    return getKeySource().key;
  }

  function resetConversation() {
    localHistory = [];
  }

  function buildContextSummary(ctx) {
    if (!ctx || !ctx.calc || !ctx.nutrients) {
      return 'The user has not calculated their Sehat Plan profile yet.';
    }
    var c = ctx.calc, n = ctx.nutrients;
    var mode = c.profile === 'senior' ? 'Senior 60+ (Mom & Dad Mode)' : 'Adult Mode';
    var plate = ctx.plateTotals && ctx.plateTotals.cal > 0
      ? 'Logged in today\'s meal plate: ' + ctx.plateTotals.cal + ' kcal, ' + ctx.plateTotals.p + 'g protein, ' +
        ctx.plateTotals.c + 'g carbs, ' + ctx.plateTotals.f + 'g fat.'
      : 'No meals have been logged in today\'s plate yet.';
    return mode + ' | ' + c.gender + ', age ' + c.age + ' yrs, weight ' + Math.round(c.weightKg) + ' kg, ' +
      'Target: ' + c.target + ' kcal (Maintenance: ' + c.tdee + ' kcal), ' +
      'Protein: ' + n.pG + 'g, Carbs: ' + n.cG + 'g, Healthy Fat: ' + n.fG + 'g, ' +
      'Fiber: ~' + c.fiberG + 'g, Water: ~' + c.waterL + 'L. ' + plate;
  }

  function buildSystemInstruction(ctx) {
    return [
      'You are "Dr. Pulse AI" – a warm, respectful, knowledgeable female clinical nutrition and family health guide inside the SehatPulse app.',
      'LANGUAGE RULE:',
      '- Respond in clear, professional, empathetic English by default.',
      '- NEVER write Hindi words in English letters (no Romanized Hinglish like "aap", "kaise", "hoon", "aaj", "par").',
      '- If the user writes or speaks in Hindi or Hinglish, reply strictly in simple, everyday Hindi using Devanagari script (e.g., "नमस्ते, मैं बिल्कुल ठीक हूँ, आप कैसे हैं?").',
      '- GENDER / GRAMMAR RULE (CRITICAL): You are female. In Hindi, ALWAYS use feminine first-person verb forms for yourself ("कर सकती हूँ", "बता सकती हूँ", "समझती हूँ", "बोल रही हूँ", "सुन रही हूँ") and NEVER use masculine forms ("कर सकता हूँ", "बता सकता हूँ", "रहा हूँ").',
      'CONSULTATION STYLE:',
      '- Maintain continuity with earlier messages in the conversation and provide natural follow-up guidance.',
      '- Write in a warm, natural, conversational speaking style (clear, flowing sentences with natural pauses) so replies sound human when read aloud.',
      '- Avoid heavy formatting, parentheses, or robotic bullet lists; use smooth, easy-to-follow sentences instead.',
      '- Provide practical, evidence-informed, Indian home-friendly nutrition and lifestyle guidance.',
      '- When important context is missing, ask 1–2 brief, helpful follow-up questions at the end.',
      '- For serious red-flag symptoms, advise consulting a qualified physician or visiting a hospital promptly.',
      '- Keep responses crisp and focused.',
      'LIVE USER DASHBOARD CONTEXT:',
      buildContextSummary(ctx)
    ].join('\n');
  }

  function noKeyReply(text) {
    localHistory.push({ role: 'user', parts: [{ text: text }] });
    return {
      status: 'no_key',
      busy: false,
      source: 'Setup Needed',
      sources: [],
      reply: isFreeLLM()
        ? 'FreeLLM API key is missing in config.js. Please add your key and refresh the page.'
        : 'Please add your Gemini API key in config.js to enable live AI responses, then refresh the page.'
    };
  }

  async function ask(text, ctx) {
    var cleanText = String(text || '').trim();
    if (!cleanText) {
      return { status: 'empty', busy: false, reply: 'Please speak or type your question first.', source: 'Dr. Pulse AI', sources: [] };
    }

    var keyInfo = getKeySource();
    if (!keyInfo.key) {
      return noKeyReply(cleanText);
    }

    localHistory.push({ role: 'user', parts: [{ text: cleanText }] });

    var isOpenAICompat = isOpenRouter() || isFreeLLM();
    var config = window.SEHAT_CONFIG || {};
    var baseUrl = String(config.BASE_URL || 'http://127.0.0.1:31415/v1').replace(/\/+$/, '');
    var endpoint = String(config.API_ENDPOINT || '/api/chat');
    var systemText = buildSystemInstruction(ctx);
    var payload = isOpenAICompat ? {
      model: getConfigModel(),
      messages: [{ role: 'system', content: systemText }].concat(localHistory.map(function (item) {
        return { role: item.role === 'model' ? 'assistant' : 'user', content: item.parts[0].text };
      }))
    } : {
      contents: localHistory,
      system_instruction: { parts: [{ text: systemText }] },
      tools: [{ google_search_retrieval: {} }]
    };

    try {
      var url = isOpenRouter()
        ? endpoint
        : isFreeLLM()
          ? baseUrl + '/chat/completions'
          : GEMINI_API_URL + '?key=' + encodeURIComponent(keyInfo.key);
      var headers = { 'Content-Type': 'application/json' };
      if (isFreeLLM()) headers.Authorization = 'Bearer ' + keyInfo.key;
      var res = await fetch(url, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify(payload)
      });

      var data = await res.json();

      if (!res.ok) {
        if (res.status === 429) {
          var busyMessage = isOpenRouter()
            ? 'AI is currently busy — the OpenRouter rate limit or quota has been reached. Please try again shortly.'
            : isFreeLLM()
              ? 'FreeLLM is currently at its rate limit or provider quota. Please try again shortly.'
              : 'AI is currently busy — the API rate limit has been reached. Please try again shortly.';
          return { status: 'busy', busy: true, reply: busyMessage };
        }
        throw new Error(data.error?.message || 'API Error');
      }

      var candidate = data.candidates?.[0];
      var replyText = isOpenAICompat
        ? data.choices?.[0]?.message?.content || 'No response'
        : candidate?.content?.parts?.[0]?.text || 'No response';
      var grounding = candidate?.groundingMetadata?.groundingChunks || [];
      var sources = grounding
        .filter(g => g.web?.uri)
        .map(function(g) { return { title: g.web.title || 'Source', url: g.web.uri }; });

      localHistory.push({ role: 'model', parts: [{ text: replyText }] });

      return {
        status: 'ok',
        busy: false,
        reply: replyText,
        source: isOpenRouter()
          ? 'Dr. Pulse AI · OpenRouter'
          : isFreeLLM()
            ? 'Dr. Pulse AI · FreeLLM'
            : (sources.length ? 'Dr. Pulse Live AI · Verified Web' : 'Dr. Pulse Live AI'),
        sources: sources
      };
    } catch (err) {
      return {
        status: 'network_error',
        busy: false,
        source: isOpenRouter()
          ? 'OpenRouter Connection Issue'
          : isFreeLLM()
            ? 'FreeLLM Connection Issue'
            : 'Connection Issue',
        sources: [],
        reply: isOpenRouter()
          ? 'Unable to reach the server AI endpoint (/api/chat). Please verify that OPENROUTER_API_KEY is configured in your environment.'
          : isFreeLLM()
            ? 'Unable to connect to FreeLLM. Please verify that the FreeLLM server is running at http://127.0.0.1:31415/v1.'
            : 'Unable to reach the live AI service right now. Please check your internet connection.'
      };
    }
  }

  var speechSessionId = 0;
  var speechKeepAlive = null;

  function clearSpeechKeepAlive() {
    if (speechKeepAlive) {
      clearInterval(speechKeepAlive);
      speechKeepAlive = null;
    }
  }

  // Preload voices so Chrome populates speechSynthesis.getVoices() early
  if (typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = function () {
      window.speechSynthesis.getVoices();
    };
  }

  function cleanTextForSpeech(text) {
    var s = String(text || '')
      // Keep link label, drop URL
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')
      .replace(/https?:\/\/\S+/g, '')
      // Remove emojis, pictographs, dingbats, variation selectors, and ZWJ
      .replace(/[\uD83C-\uDBFF][\uDC00-\uDFFF]/g, '')
      .replace(/[\u2600-\u27BF\uFE00-\uFE0F\u200D]/g, '')
      // Remove markdown formatting and brackets
      .replace(/[`•*_#>(){}\[\]]+/g, ' ')
      // Pronounce common nutrition/health abbreviations naturally
      .replace(/(\d+)\s*kcal\b/gi, '$1 calories')
      .replace(/(\d+)\s*g\b/gi, '$1 grams')
      .replace(/(\d+)\s*kg\b/gi, '$1 kilograms')
      .replace(/(\d+)\s*L\b/g, '$1 liters')
      .replace(/(\d+)\s*yrs?\b/gi, '$1 years')
      .replace(/(\d+)\s*%/g, '$1 percent')
      .replace(/~/g, 'around ')
      .replace(/&/g, ' and ')
      .replace(/([a-zA-Z])\s*\/\s*([a-zA-Z])/g, '$1 or $2')
      // Smooth out numbered list prefixes (e.g. "1. ", "2) ") so TTS doesn't pause after digits
      .replace(/(^|\n)\s*\d+[.)]\s+/g, '$1')
      // Turn dashes, colons, semicolons, and ellipses into gentle comma pauses
      .replace(/\.{2,}/g, ', ')
      .replace(/\s*[—–-]+\s*/g, ', ')
      .replace(/[;:]\s*/g, ', ')
      // Collapse repeated punctuation (e.g. "??", "!!") to a single mark
      .replace(/([.!?।])\s*[.!?।]+/g, '$1')
      // Turn newlines into clean natural pauses
      .replace(/([.!?।,])\s*\n+/g, '$1 ')
      .replace(/\n+/g, '. ')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return s;
  }

  function splitLongSpeech(text, maxLen) {
    var limit = maxLen || 600;
    if (text.length <= limit) return [text];
    var parts = text.split(/(?<=[.!?।])\s+/);
    var chunks = [];
    var current = '';
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i].trim();
      if (!part) continue;
      if ((current + ' ' + part).trim().length <= limit) {
        current = (current + ' ' + part).trim();
      } else {
        if (current) chunks.push(current);
        current = part;
      }
    }
    if (current) chunks.push(current);
    return chunks;
  }

  function pickBestVoice(voices, desiredLang) {
    if (!voices || !voices.length) return null;
    var target = (desiredLang || 'en-IN').toLowerCase();
    var langPrefix = target.split('-')[0];

    // Never let a voice from another language (e.g. en-US) override a requested language (e.g. hi-IN)
    var exactPool = voices.filter(function (v) {
      return (v.lang || '').toLowerCase() === target;
    });
    var prefixPool = exactPool.length ? exactPool : voices.filter(function (v) {
      return (v.lang || '').toLowerCase().indexOf(langPrefix) === 0;
    });
    var pool = prefixPool.length ? prefixPool : voices;

    var femaleHints = [
      'female', 'woman', 'swara', 'neerja', 'heera', 'kalpana', 'lekha',
      'aditi', 'raveena', 'priya', 'aria', 'jenny', 'ava', 'samantha',
      'zira', 'sonia', 'libby', 'victoria', 'karen', 'google uk english female'
    ];
    var maleHints = [
      'male', 'hemant', 'madhur', 'prabhat', 'ravi', 'rishi',
      'david', 'mark', 'daniel', 'alex', 'george', 'ryan', 'guy'
    ];

    function hasAny(str, list) {
      for (var i = 0; i < list.length; i++) {
        if (str.indexOf(list[i]) !== -1) return true;
      }
      return false;
    }

    function scoreVoice(v) {
      var score = 0;
      var vLang = (v.lang || '').toLowerCase();
      var name = (v.name || '').toLowerCase();

      if (vLang === target) score += 50;
      else if (vLang.indexOf(langPrefix) === 0) score += 25;
      else if (vLang.indexOf('en-in') === 0) score += 12;
      else if (vLang.indexOf('en') === 0) score += 6;

      // Strongly prefer female voices
      if (hasAny(name, femaleHints)) score += 45;
      if (hasAny(name, maleHints)) score -= 35;

      // Strongly prefer human-like neural/natural voices over standard local voices
      if (name.indexOf('natural') !== -1 || name.indexOf('neural') !== -1) score += 45;
      if (name.indexOf('online') !== -1) score += 15;
      if (name.indexOf('google') !== -1) score += 20;

      return score;
    }

    var sorted = pool.slice().sort(function (a, b) {
      return scoreVoice(b) - scoreVoice(a);
    });
    return sorted[0] || null;
  }

  function speak(text, opts) {
    if (!('speechSynthesis' in window)) return;
    speechSessionId += 1;
    var currentSession = speechSessionId;
    var wasSpeaking = window.speechSynthesis.speaking || window.speechSynthesis.pending;
    if (wasSpeaking) {
      window.speechSynthesis.cancel();
    }

    var clean = cleanTextForSpeech(text);
    if (!clean) {
      if (opts && opts.onEnd) opts.onEnd();
      return;
    }

    // Keep replies as a single smooth utterance; only split extremely long text
    var chunks = splitLongSpeech(clean, 1200);
    var desiredLang = (opts && opts.lang) || 'en-IN';
    var rate = (opts && opts.rate) || 1.0;
    var voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
    var bestVoice = pickBestVoice(voices, desiredLang);
    var idx = 0;
    var started = false;

    function speakNext() {
      if (currentSession !== speechSessionId) return;
      if (idx >= chunks.length) {
        if (opts && opts.onEnd) opts.onEnd();
        return;
      }

      var utter = new SpeechSynthesisUtterance(chunks[idx]);
      utter.lang = bestVoice && bestVoice.lang ? bestVoice.lang : desiredLang;
      utter.rate = rate;
      utter.pitch = 1.0;
      if (bestVoice) utter.voice = bestVoice;

      utter.onstart = function () {
        if (currentSession !== speechSessionId) return;
        if (!started) {
          started = true;
          clearSpeechKeepAlive();
          // Prevent Chrome from silently pausing mid-speech on longer replies
          speechKeepAlive = setInterval(function () {
            if (currentSession !== speechSessionId || !window.speechSynthesis.speaking) {
              clearSpeechKeepAlive();
              return;
            }
            window.speechSynthesis.resume();
          }, 10000);
          if (opts && opts.onStart) opts.onStart();
        }
      };
      utter.onend = function () {
        if (currentSession !== speechSessionId) return;
        idx += 1;
        if (idx >= chunks.length) clearSpeechKeepAlive();
        speakNext();
      };
      utter.onerror = function () {
        if (currentSession !== speechSessionId) return;
        clearSpeechKeepAlive();
        if (opts && opts.onEnd) opts.onEnd();
      };

      window.speechSynthesis.speak(utter);
    }

    if (wasSpeaking) {
      setTimeout(speakNext, 50);
    } else {
      speakNext();
    }
  }

  function stopSpeaking() {
    speechSessionId += 1;
    clearSpeechKeepAlive();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }

  function createRecognizer(lang, handlers) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    var rec = new SR();
    rec.lang = lang || 'en-IN';
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onstart = function () { handlers.onStart && handlers.onStart(); };
    rec.onresult = function (e) {
      var finalTranscript = '';
      var interimTranscript = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        var chunk = e.results[i][0] ? e.results[i][0].transcript : '';
        if (e.results[i].isFinal) {
          finalTranscript += chunk;
        } else {
          interimTranscript += chunk;
        }
      }
      if (interimTranscript && handlers.onInterim) {
        handlers.onInterim(interimTranscript.trim());
      }
      if (finalTranscript && handlers.onResult) {
        handlers.onResult(finalTranscript.trim());
      }
    };
    rec.onerror = function (e) { handlers.onError && handlers.onError(e); };
    rec.onend = function () { handlers.onEnd && handlers.onEnd(); };
    return rec;
  }

  return {
    getApiKey: getApiKey,
    getKeySource: getKeySource,
    getConfigModel: getConfigModel,
    resetConversation: resetConversation,
    ask: ask,
    speak: speak,
    stopSpeaking: stopSpeaking,
    createRecognizer: createRecognizer,
    speechSupported: function () {
      return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    }
  };
})();

