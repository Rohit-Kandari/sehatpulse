/* SehatPulse – Dr. Pulse AI (Live Multi-Turn Hindi/Hinglish Health Assistant)
   - Uses the configured OpenAI-compatible local provider or Gemini endpoint.
   - Clearly surfaces "Abhi AI busy hai" when quota/limit (429) hits.
   - Reads the API key only from config.js. */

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
      return 'User ne abhi Sehat Plan tab me profile details nahi bhari hain.';
    }
    var c = ctx.calc, n = ctx.nutrients;
    var mode = c.profile === 'senior' ? 'Senior 60+ (Mom & Dad Mode)' : 'Adult Mode';
    var plate = ctx.plateTotals && ctx.plateTotals.cal > 0
      ? 'Aaj thali me logged: ' + ctx.plateTotals.cal + ' kcal, ' + ctx.plateTotals.p + 'g protein, ' +
        ctx.plateTotals.c + 'g carbs, ' + ctx.plateTotals.f + 'g fat.'
      : 'Aaj ki thali me abhi kuch add nahi hua hai.';
    return mode + ' | ' + c.gender + ', age ' + c.age + ' yrs, weight ' + Math.round(c.weightKg) + ' kg, ' +
      'Target: ' + c.target + ' kcal (Maintenance: ' + c.tdee + ' kcal), ' +
      'Protein: ' + n.pG + 'g, Carbs: ' + n.cG + 'g, Healthy Fat: ' + n.fG + 'g, ' +
      'Fiber: ~' + c.fiberG + 'g, Water: ~' + c.waterL + 'L. ' + plate;
  }

  function buildSystemInstruction(ctx) {
    return [
      'Aap "Dr. Pulse AI" hain – ek warm, respectful, knowledgeable Indian family doctor aur clinical nutrition guide jo SehatPulse app ke andar baat kar raha hai.',
      'LANGUAGE RULE:',
      '- Hamesha natural, aasaan aur normal bol-chal wali Hindi / Hinglish me baat karein.',
      '- Jaise ek caring family doctor WhatsApp ya clinic me normal tarike se samjhata hai.',
      '- Agar user English me pooche toh simple warm English me jawab dein.',
      'END-TO-END CONSULTATION STYLE:',
      '- Conversation ki pichli baaton ko dhyan me rakhein aur natural follow-up jawab dein.',
      '- Jab trustworthy medical/nutrition web sources available hon, unhe verify karke sahi, practical aur Indian home-friendly salah dein.',
      '- Seedhe simple points me batayein.',
      '- Jab zaroori jaankari missing ho, toh jawab ke end me 1–2 pyaare aur short follow-up sawal poochhein.',
      '- Serious red flags par turant doctor/hospital jaane ki salah dein.',
      '- Response crisp rakhein.',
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
        ? 'FreeLLM API key config.js me missing hai. Key add karke page refresh karein.'
        : 'Live AI ke liye Gemini API key config.js me add karein, phir page refresh karein.'
    };
  }

  async function ask(text, ctx) {
    var cleanText = String(text || '').trim();
    if (!cleanText) {
      return { status: 'empty', busy: false, reply: 'Kripya apna sawal bolkar ya likhkar poochhein.', source: 'Dr. Pulse AI', sources: [] };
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
            ? 'Abhi AI busy hai – OpenRouter rate limit ya quota reach ho gaya hai. Thodi der baad try karein.'
            : isFreeLLM()
              ? 'FreeLLM abhi rate limit ya provider quota par hai. Thodi der baad try karein.'
              : 'Abhi AI busy hai – API limit reach ho gayi hai.';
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
          ? 'Server AI endpoint (/api/chat) se connect nahi ho pa raha. Vercel par OPENROUTER_API_KEY set hai ya nahi, ye check karein.'
          : isFreeLLM()
            ? 'FreeLLM se connect nahi ho pa raha. FreeLLM app/server chalu hai aur API http://127.0.0.1:31415/v1 par available hai, ye check karein.'
            : 'Abhi live AI se connect nahi ho pa raha hai. Internet connection check karein.'
      };
    }
  }

  function speak(text, opts) {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    var clean = String(text || '')
      .replace(/https?:\/\/\S+/g, '')
      .replace(/[•*_#]+/g, '')
      .replace(/\n+/g, '. ');
    var utter = new SpeechSynthesisUtterance(clean);
    var desiredLang = (opts && opts.lang) || 'hi-IN';
    utter.lang = desiredLang;
    utter.rate = (opts && opts.rate) || 0.92;
    utter.pitch = 1.0;

    var voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
    var match = voices.find(function (v) { return v.lang === desiredLang; }) ||
                voices.find(function (v) { return v.lang && v.lang.indexOf('hi') === 0; }) ||
                voices.find(function (v) { return v.lang && v.lang.indexOf('en-IN') === 0; }) ||
                voices.find(function (v) { return v.lang && v.lang.indexOf('en') === 0; });
    if (match) utter.voice = match;

    if (opts && opts.onStart) utter.onstart = opts.onStart;
    if (opts && opts.onEnd) {
      utter.onend = opts.onEnd;
      utter.onerror = opts.onEnd;
    }
    window.speechSynthesis.speak(utter);
  }

  function stopSpeaking() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }

  function createRecognizer(lang, handlers) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    var rec = new SR();
    rec.lang = lang || 'hi-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = function () { handlers.onStart && handlers.onStart(); };
    rec.onresult = function (e) {
      var transcript = e.results && e.results[0] && e.results[0][0] ? e.results[0][0].transcript : '';
      handlers.onResult && handlers.onResult(transcript);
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

