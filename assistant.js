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
      'You are "Dr. Pulse AI" – a warm, respectful, knowledgeable clinical nutrition and family health guide inside the SehatPulse app.',
      'LANGUAGE RULE:',
      '- Respond in clear, professional, empathetic English by default.',
      '- If the user writes or speaks in Hindi or Hinglish, respond naturally in clear, polite Hindi or Hinglish.',
      'CONSULTATION STYLE:',
      '- Maintain continuity with earlier messages in the conversation and provide natural follow-up guidance.',
      '- Provide practical, evidence-informed, Indian home-friendly nutrition and lifestyle guidance.',
      '- Structure key recommendations in concise, easy-to-read points.',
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

