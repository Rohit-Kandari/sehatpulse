/* SehatPulse App Controller */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var qa = function (sel) { return document.querySelectorAll(sel); };
  var show = function (el, v) { el.classList.toggle('hidden', !v); };

  var STORAGE_KEY = 'sehatpulse_state_v1';

  var state = {
    unit: 'metric',
    profile: 'adult', // 'adult' | 'senior'
    diet: 'balanced',
    customPct: { p: 30, c: 45, f: 25 },
    lastPct: null,
    calc: null,
    sehatNutrients: null,
    plate: {}, // { foodId: qty }
    foodFilter: 'all',
    careFilter: 'all',
    easyRead: false
  };

  var plateTotals = { cal: 0, p: 0, c: 0, f: 0, fiber: 0 };
  var activeRecognizer = null;
  var isListening = false;
  var currentModalPrompt = '';

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        unit: state.unit,
        profile: state.profile,
        diet: state.diet,
        customPct: state.customPct,
        calc: state.calc,
        plate: state.plate,
        easyRead: state.easyRead
      }));
    } catch (e) {}
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (saved.unit) state.unit = saved.unit;
      if (saved.profile) state.profile = saved.profile;
      if (saved.diet) state.diet = saved.diet;
      if (saved.customPct) state.customPct = saved.customPct;
      if (saved.plate && typeof saved.plate === 'object') state.plate = saved.plate;
      if (saved.easyRead) state.easyRead = true;
      if (saved.calc) state.calc = saved.calc;
    } catch (e) {}
  }

  // ── Tab Navigation ────────────────────────────────
  function switchTab(tabName) {
    qa('.nav-tab').forEach(function (t) {
      var on = t.dataset.tab === tabName;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    qa('.tab-panel').forEach(function (p) {
      p.classList.toggle('active', p.id === 'tab-' + tabName);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  qa('.nav-tab').forEach(function (btn) {
    btn.addEventListener('click', function () { switchTab(btn.dataset.tab); });
  });

  $('quickTalkBtn').addEventListener('click', function () { switchTab('coach'); });
  $('parentsTalkBtn').addEventListener('click', function () { switchTab('coach'); });
  $('sendToMealsBtn').addEventListener('click', function () { switchTab('meals'); });

  // ── Easy Read Accessibility Toggle ────────────────
  function applyEasyRead() {
    document.body.classList.toggle('easy-read', state.easyRead);
    $('easyReadBtn').setAttribute('aria-pressed', state.easyRead ? 'true' : 'false');
  }

  $('easyReadBtn').addEventListener('click', function () {
    state.easyRead = !state.easyRead;
    applyEasyRead();
    saveState();
  });

  // ── Profile Mode (Adult vs Senior 60+) ────────────
  function applyProfileUI() {
    qa('.mode-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.profile === state.profile);
    });
  }

  qa('.mode-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.profile = btn.dataset.profile;
      applyProfileUI();
      if (state.calc) calculate(false);
      saveState();
    });
  });

  // ── Unit Toggle ───────────────────────────────────
  function applyUnitUI(convertValues, prevUnit) {
    qa('.unit-toggle button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.unit === state.unit);
    });
    var isM = state.unit === 'metric';
    $('weightUnit').textContent = isM ? 'kg' : 'lbs';
    show($('heightMetricField'), isM);
    show($('heightImperialField'), !isM);
    $('weight').placeholder = isM ? '72' : '158';

    if (convertValues && prevUnit !== state.unit) {
      var wVal = parseFloat($('weight').value);
      if (!isNaN(wVal)) {
        $('weight').value = isM ? (wVal * 0.453592).toFixed(1) : Math.round(wVal * 2.20462);
      }
      if (isM) {
        var ft = parseFloat($('heightFt').value);
        var inch = parseFloat($('heightIn').value) || 0;
        if (!isNaN(ft)) $('heightCm').value = Math.round((ft * 12 + inch) * 2.54);
      } else {
        var cm = parseFloat($('heightCm').value);
        if (!isNaN(cm)) {
          var totalIn = Math.round(cm / 2.54);
          $('heightFt').value = Math.floor(totalIn / 12);
          $('heightIn').value = totalIn % 12;
        }
      }
    }
  }

  qa('.unit-toggle button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (btn.dataset.unit === state.unit) return;
      var prev = state.unit;
      state.unit = btn.dataset.unit;
      applyUnitUI(true, prev);
      if (state.calc) {
        var dir = window.SehatEngine.dirOf(state.calc.effectiveRate);
        if (dir !== 'maintain') {
          var val = parseFloat($('tlRange').value);
          var kg = prev === 'metric' ? val : val * 0.453592;
          setupSlider(dir, state.unit === 'metric' ? kg : kg * 2.20462);
        }
        renderResults();
      }
      saveState();
    });
  });

  // ── Quick Samples (Me, Mom, Dad) ──────────────────
  var SAMPLES = {
    'adult-cut': { profile: 'adult', gender: 'male', age: 26, weightKg: 78, heightCm: 176, activity: '1.55', goal: '-0.5' },
    'mom':       { profile: 'senior', gender: 'female', age: 62, weightKg: 62, heightCm: 158, activity: '1.375', goal: '0' },
    'dad':       { profile: 'senior', gender: 'male', age: 65, weightKg: 72, heightCm: 170, activity: '1.375', goal: '0' }
  };

  qa('.chip[data-sample]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var s = SAMPLES[btn.dataset.sample];
      if (!s) return;
      state.profile = s.profile;
      state.unit = 'metric';
      applyProfileUI();
      applyUnitUI(false, state.unit);
      document.querySelector('input[name="gender"][value="' + s.gender + '"]').checked = true;
      $('age').value = s.age;
      $('weight').value = s.weightKg;
      $('heightCm').value = s.heightCm;
      $('activity').value = s.activity;
      $('goal').value = s.goal;
      calculate(true);
    });
  });

  // ── Diet Tabs & Custom Sliders ────────────────────
  function syncDietUI() {
    qa('.diet-pills button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.diet === state.diet);
    });
    show($('customBox'), state.diet === 'custom');
  }

  qa('.diet-pills button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (btn.dataset.diet === state.diet) return;
      state.diet = btn.dataset.diet;
      if (state.diet === 'custom' && state.lastPct) {
        state.customPct = { p: state.lastPct.p, c: state.lastPct.c, f: state.lastPct.f };
      }
      syncDietUI();
      if (state.calc) renderResults();
      saveState();
    });
  });

  qa('.cs-slider').forEach(function (el) {
    el.addEventListener('input', function () {
      state.customPct = window.SehatEngine.rebalanceCustom(state.customPct, el.dataset.sehat, parseInt(el.value, 10));
      if (state.calc) renderResults();
      saveState();
    });
  });

  // ── Validation & Calculation ──────────────────────
  function validate(loud) {
    var m = state.unit === 'metric';
    var specs = [
      { el: $('age'), label: 'age', min: 15, max: 100, unit: 'yrs' },
      { el: $('weight'), label: 'weight', min: m ? 30 : 66, max: m ? 300 : 660, unit: m ? 'kg' : 'lbs' },
      m ? { el: $('heightCm'), label: 'height', min: 100, max: 250, unit: 'cm' }
        : { el: $('heightFt'), label: 'height', min: 3, max: 8, unit: 'ft' }
    ];
    var bad = null;
    specs.forEach(function (f) {
      var v = parseFloat(f.el.value);
      var empty = f.el.value === '' || isNaN(v);
      var ok = !empty && v >= f.min && v <= f.max;
      if (loud) f.el.classList.toggle('input-error', !ok);
      if (!ok && !bad) bad = { f: f, empty: empty };
    });
    if (!loud) return !bad;
    var msg = $('errorMsg');
    if (bad) {
      msg.textContent = bad.empty
        ? 'Please enter your ' + bad.f.label + ' to calculate.'
        : bad.f.label.charAt(0).toUpperCase() + bad.f.label.slice(1) + ' should be between ' + bad.f.min + ' and ' + bad.f.max + ' ' + bad.f.unit + '.';
      show(msg, true);
      bad.f.el.focus();
      return false;
    }
    show(msg, false);
    return true;
  }

  function calculate(loud) {
    if (!validate(loud)) return;
    var gender = document.querySelector('input[name="gender"]:checked').value;
    var age = parseFloat($('age').value);
    var weightKg, heightCm;
    if (state.unit === 'metric') {
      weightKg = parseFloat($('weight').value);
      heightCm = parseFloat($('heightCm').value);
    } else {
      weightKg = parseFloat($('weight').value) * 0.453592;
      heightCm = ((parseFloat($('heightFt').value) || 0) * 12 + (parseFloat($('heightIn').value) || 0)) * 2.54;
    }

    var prevDir = state.calc ? window.SehatEngine.dirOf(state.calc.effectiveRate) : null;
    state.calc = window.SehatEngine.calculateCalories({
      gender: gender,
      age: age,
      weightKg: weightKg,
      heightCm: heightCm,
      activity: parseFloat($('activity').value),
      rate: parseFloat($('goal').value),
      profile: state.profile
    });

    var dir = window.SehatEngine.dirOf(state.calc.effectiveRate);
    if (dir !== 'maintain' && dir !== prevDir) setupSlider(dir, null);

    renderResults();
    saveState();
  }

  function fmtKcal(n) { return Math.round(n).toLocaleString('en-IN'); }
  function uLabel() { return state.unit === 'metric' ? 'kg' : 'lbs'; }

  function setupSlider(dir, val) {
    var cfg = dir === 'lose'
      ? (state.unit === 'metric' ? [50, 10] : [100, 20])
      : (state.unit === 'metric' ? [30, 5] : [60, 10]);
    var el = $('tlRange');
    el.max = cfg[0];
    el.value = Math.max(1, Math.min(cfg[0], Math.round(val == null ? cfg[1] : val)));
    $('sliderMin').textContent = '1 ' + uLabel();
    $('sliderMax').textContent = cfg[0] + ' ' + uLabel();
    $('sliderTitle').textContent = (dir === 'lose' ? 'Goal to lose (' : 'Goal to gain (') + uLabel() + ')';
  }

  function updateTimeline() {
    if (!state.calc) return;
    var dir = window.SehatEngine.dirOf(state.calc.effectiveRate);
    if (dir === 'maintain' || state.calc.noDeficit) return;
    var amount = parseInt($('tlRange').value, 10);
    $('sliderBubble').textContent = amount + ' ' + uLabel();
    var amountKg = state.unit === 'metric' ? amount : amount * 0.453592;
    var weeks = amountKg / Math.abs(state.calc.actualRate);
    var days = Math.round(weeks * 7);
    var when = weeks < 1
      ? 'about ' + days + (days === 1 ? ' day' : ' days')
      : 'about ' + Math.round(weeks) + ' weeks' + (weeks >= 9 ? ' (~' + Math.round(weeks / 4.345) + ' months)' : '');
    var dt = new Date(Date.now() + days * 86400000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
    $('rMain').textContent = dir === 'lose' ? 'Estimated loss' : 'Estimated gain';
    $('rHighlight').innerHTML = amount + ' ' + uLabel() + '<span>in ' + when + '</span><span class="rdate">Around ' + dt + '</span>';
  }

  $('tlRange').addEventListener('input', updateTimeline);

  function renderResults() {
    if (!state.calc) return;
    var c = state.calc;
    var m = window.SehatEngine.computeNutrients(c, state.diet, state.customPct);
    state.sehatNutrients = m;
    state.lastPct = { p: m.pPct, c: m.cPct, f: m.fPct };

    show($('placeholder'), false);
    show($('resultsPanel'), true);

    var dir = window.SehatEngine.dirOf(c.effectiveRate);
    $('calValue').textContent = fmtKcal(c.target);
    $('donutCal').textContent = c.target;

    var diff = Math.round(c.target - c.tdee);
    if (dir === 'maintain' || c.noDeficit) {
      $('calLabel').textContent = c.profile === 'senior' ? 'Senior daily maintenance calories' : 'Daily calories to maintain';
      $('calSub').textContent = c.noDeficit ? 'Safety floor prevents an unsafe deficit.' : 'Balanced for steady energy and weight.';
    } else {
      $('calLabel').textContent = 'Daily calories to ' + dir + ' ' + Math.abs(c.actualRate).toFixed(2).replace(/\.00$/, '') + ' kg/week';
      $('calSub').textContent = fmtKcal(Math.abs(diff)) + ' kcal ' + (diff < 0 ? 'below' : 'above') + ' maintenance (' + fmtKcal(c.tdee) + ' kcal).';
    }

    var notes = [];
    if (c.seniorRateCapped) notes.push('Senior 60+ mode capped the fat-loss pace gently at 0.5 kg/week to protect energy, bones, and muscle.');
    if (c.noDeficit) notes.push('Maintenance is already at or below ' + fmtKcal(c.floor) + ' kcal, so no deficit was applied.');
    else if (c.floored) notes.push('Target raised to the safety floor of ' + fmtKcal(c.floor) + ' kcal/day.');
    if (dir === 'lose' && c.age < 18) notes.push('Because you are under 18, please check with a doctor before dieting.');
    if (dir === 'lose' && !c.noDeficit && Math.abs(c.actualRate) > c.weightKg * 0.01) {
      notes.push('Pace exceeds 1% of body weight/week; a slower cut helps hold onto muscle.');
    }
    var alertEl = $('goalNote');
    alertEl.innerHTML = notes.map(function (n) { return '<p>' + n + '</p>'; }).join('');
    show(alertEl, notes.length > 0);

    $('tpg').textContent = m.pG + 'g';
    $('tpc').textContent = m.pCal + ' kcal';
    $('tpp').textContent = m.pPct + '%';

    $('tcg').textContent = m.cG + 'g';
    $('tcc').textContent = m.cCal + ' kcal';
    $('tcp').textContent = m.cPct + '%';

    $('tfg').textContent = m.fG + 'g';
    $('tfc').textContent = m.fCal + ' kcal';
    $('tfp').textContent = m.fPct + '%';

    var circ = 2 * Math.PI * 48;
    var pL = circ * m.pFrac, cL = circ * m.cFrac, fL = circ * m.fFrac;
    $('dProtein').setAttribute('stroke-dasharray', pL + ' ' + circ);
    $('dProtein').setAttribute('stroke-dashoffset', '0');
    $('dCarbs').setAttribute('stroke-dasharray', cL + ' ' + circ);
    $('dCarbs').setAttribute('stroke-dashoffset', String(-pL));
    $('dFat').setAttribute('stroke-dasharray', fL + ' ' + circ);
    $('dFat').setAttribute('stroke-dashoffset', String(-(pL + cL)));

    $('barP').style.width = m.pPct + '%';
    $('barC').style.width = m.cPct + '%';
    $('barF').style.width = m.fPct + '%';

    $('sehatNote').textContent = window.SehatEngine.explainSplit(m, state.diet);
    if (state.diet === 'custom') {
      qa('.cs-slider').forEach(function (el) { el.value = state.customPct[el.dataset.sehat]; });
      $('csVP').textContent = m.pPct + '% · ' + m.pG + 'g';
      $('csVC').textContent = m.cPct + '% · ' + m.cG + 'g';
      $('csVF').textContent = m.fPct + '% · ' + m.fG + 'g';
    }

    $('statBmr').textContent = fmtKcal(c.bmr);
    $('statTdee').textContent = fmtKcal(c.tdee);
    $('statFiber').textContent = c.fiberG + ' g';
    $('statWater').textContent = c.waterL + ' L';
    show($('seniorBonus'), c.profile === 'senior');

    var hasTL = dir !== 'maintain' && !c.noDeficit;
    show($('timelineBox'), hasTL);
    if (hasTL) updateTimeline();

    updateMealProgress();
    updateCoachContext();
  }

  $('calcBtn').addEventListener('click', function () { calculate(true); });
  qa('#inputCard input, #inputCard select').forEach(function (el) {
    el.addEventListener('input', function () { if (state.calc) calculate(false); });
  });

  $('copyBtn').addEventListener('click', function () {
    if (!state.calc || !state.sehatNutrients) return;
    var c = state.calc, m = state.sehatNutrients;
    var txt = [
      'SehatPulse Daily Plan (' + (c.profile === 'senior' ? 'Senior 60+' : 'Adult') + ')',
      'Calories: ' + c.target + ' kcal (TDEE ' + c.tdee + ')',
      'Protein: ' + m.pG + 'g | Carbs: ' + m.cG + 'g | Fat: ' + m.fG + 'g',
      'Fiber: ~' + c.fiberG + 'g | Water: ~' + c.waterL + 'L'
    ].join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).catch(function () {});
    }
    var b = $('copyBtn');
    b.textContent = 'Copied!';
    setTimeout(function () { b.textContent = 'Copy'; }, 1400);
  });

  // ── Indian Meal Builder ───────────────────────────
  function foodById(id) {
    return window.SehatData.foods.find(function (f) { return f.id === id; });
  }

  function renderFoods() {
    var term = ($('foodSearch').value || '').toLowerCase().trim();
    var filt = state.foodFilter;
    var list = window.SehatData.foods.filter(function (f) {
      if (filt === 'breakfast' && f.meal !== 'breakfast') return false;
      if (filt === 'lunch' && f.meal !== 'lunch') return false;
      if (filt === 'snack' && f.meal !== 'snack') return false;
      if (filt === 'veg' && !f.veg) return false;
      if (filt === 'senior' && !f.senior) return false;
      if (term && (f.name + ' ' + f.note).toLowerCase().indexOf(term) === -1) return false;
      return true;
    });

    var grid = $('foodGrid');
    if (!list.length) {
      grid.innerHTML = '<div class="plate-empty">No foods matched that filter. Try another search.</div>';
      return;
    }

    grid.innerHTML = list.map(function (f) {
      var tags = [];
      tags.push('<span class="mini-tag ' + (f.veg ? 'mini-tag--veg' : '') + '">' + (f.veg ? 'Veg' : 'Non-Veg/Egg') + '</span>');
      if (f.senior) tags.push('<span class="mini-tag mini-tag--senior">Senior-Friendly</span>');
      return '<div class="food-card">' +
        '<div class="food-top"><div><div class="food-name">' + f.name + '</div><div class="food-serve">' + f.serve + '</div></div><strong>' + f.cal + ' kcal</strong></div>' +
        '<div class="food-tags">' + tags.join('') + '</div>' +
        '<div class="food-sehat-nutrients"><span>P <strong>' + f.p + 'g</strong></span><span>C <strong>' + f.c + 'g</strong></span><span>F <strong>' + f.f + 'g</strong></span><span>Fib <strong>' + f.fiber + 'g</strong></span></div>' +
        '<button type="button" class="add-btn" data-add="' + f.id + '">+ Add to Day</button>' +
      '</div>';
    }).join('');
  }

  $('foodGrid').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-add]');
    if (!btn) return;
    var id = btn.dataset.add;
    state.plate[id] = (state.plate[id] || 0) + 1;
    renderPlate();
    saveState();
  });

  $('foodSearch').addEventListener('input', renderFoods);
  qa('#foodFilters button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.foodFilter = btn.dataset.filter;
      qa('#foodFilters button').forEach(function (b) { b.classList.toggle('active', b === btn); });
      renderFoods();
    });
  });

  function renderPlate() {
    var ids = Object.keys(state.plate).filter(function (id) { return state.plate[id] > 0 && foodById(id); });
    var totals = { cal: 0, p: 0, c: 0, f: 0, fiber: 0 };
    var count = 0;

    var listEl = $('plateList');
    if (!ids.length) {
      listEl.innerHTML = '<div class="plate-empty">Your plate is empty.<br/>Tap <strong>+ Add to Day</strong> on foods or try one of the <strong>Auto</strong> plan buttons above!</div>';
    } else {
      listEl.innerHTML = ids.map(function (id) {
        var f = foodById(id);
        var qty = state.plate[id];
        count += qty;
        totals.cal += f.cal * qty;
        totals.p += f.p * qty;
        totals.c += f.c * qty;
        totals.f += f.f * qty;
        totals.fiber += f.fiber * qty;
        return '<div class="plate-item">' +
          '<div><div class="plate-item-name">' + f.name + '</div>' +
          '<div class="plate-item-meta">' + Math.round(f.cal * qty) + ' kcal · P ' + Math.round(f.p * qty) + 'g · C ' + Math.round(f.c * qty) + 'g · F ' + Math.round(f.f * qty) + 'g</div></div>' +
          '<div class="qty-controls">' +
            '<button type="button" class="qty-btn" data-dec="' + id + '">−</button>' +
            '<strong>' + qty + '</strong>' +
            '<button type="button" class="qty-btn" data-inc="' + id + '">+</button>' +
          '</div></div>';
      }).join('');
    }

    plateTotals = {
      cal: Math.round(totals.cal),
      p: Math.round(totals.p),
      c: Math.round(totals.c),
      f: Math.round(totals.f),
      fiber: Math.round(totals.fiber)
    };
    $('plateCount').textContent = count + (count === 1 ? ' item' : ' items');
    updateMealProgress();
    updateCoachContext();
  }

  $('plateList').addEventListener('click', function (e) {
    var inc = e.target.closest('[data-inc]');
    var dec = e.target.closest('[data-dec]');
    if (inc) {
      var id = inc.dataset.inc;
      state.plate[id] = (state.plate[id] || 0) + 1;
    } else if (dec) {
      var id2 = dec.dataset.dec;
      state.plate[id2] = Math.max(0, (state.plate[id2] || 0) - 1);
      if (state.plate[id2] === 0) delete state.plate[id2];
    } else return;
    renderPlate();
    saveState();
  });

  function updateMealProgress() {
    var tCal = state.calc ? state.calc.target : 2000;
    var tP = state.sehatNutrients ? state.sehatNutrients.pG : 120;
    var tC = state.sehatNutrients ? state.sehatNutrients.cG : 220;
    var tF = state.sehatNutrients ? state.sehatNutrients.fG : 60;

    $('mealTargetHint').textContent = state.calc
      ? 'Tracking against your ' + (state.calc.profile === 'senior' ? 'Senior 60+ ' : '') + 'Sehat Plan target (' + fmtKcal(tCal) + ' kcal).'
      : 'Tip: Build your profile in Sehat Plan first (currently using 2,000 kcal default).';

    function setBar(textId, barId, val, goal, unitStr) {
      $(textId).textContent = val + ' / ' + goal + ' ' + unitStr;
      var pct = Math.min(100, Math.round((val / (goal || 1)) * 100));
      $(barId).style.width = pct + '%';
    }
    setBar('mpCalText', 'mpCalBar', plateTotals.cal, tCal, 'kcal');
    setBar('mpProText', 'mpProBar', plateTotals.p, tP, 'g');
    setBar('mpCarbText', 'mpCarbBar', plateTotals.c, tC, 'g');
    setBar('mpFatText', 'mpFatBar', plateTotals.f, tF, 'g');
  }

  function applyAutoPlan(planKey) {
    state.plate = {};
    window.SehatData.autoPlans[planKey].forEach(function (id) {
      state.plate[id] = (state.plate[id] || 0) + 1;
    });
    renderPlate();
    saveState();
  }

  $('autoVegBtn').addEventListener('click', function () { applyAutoPlan('vegBalanced'); });
  $('autoProtBtn').addEventListener('click', function () { applyAutoPlan('highProtein'); });
  $('autoSeniorBtn').addEventListener('click', function () { applyAutoPlan('seniorGentle'); });
  $('clearMealsBtn').addEventListener('click', function () { state.plate = {}; renderPlate(); saveState(); });

  // ── Mom & Dad Care Hub ────────────────────────────
  function renderCareCards() {
    var filt = state.careFilter;
    var cards = window.SehatData.careCards.filter(function (c) {
      return filt === 'all' || c.category === filt;
    });
    $('careGrid').innerHTML = cards.map(function (c) {
      return '<article class="care-card">' +
        '<div class="care-img-wrap"><img src="' + c.img + '" alt="' + c.title + '" loading="lazy" /><span class="care-tag">' + c.tag + '</span></div>' +
        '<div class="care-body">' +
          '<h3>' + c.title + '</h3>' +
          '<p>' + c.summary + '</p>' +
          '<ul class="care-quick-list">' + c.foods.slice(0, 2).map(function (f) { return '<li>' + f + '</li>'; }).join('') + '</ul>' +
          '<div class="care-actions">' +
            '<button type="button" class="btn-ghost" data-view-care="' + c.id + '">View Guide</button>' +
            '<button type="button" class="btn-primary" data-ask-care="' + c.id + '">Ask Coach</button>' +
          '</div>' +
        '</div></article>';
    }).join('');
  }

  qa('#careFilters button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.careFilter = btn.dataset.care;
      qa('#careFilters button').forEach(function (b) { b.classList.toggle('active', b === btn); });
      renderCareCards();
    });
  });

  function openCareModal(card) {
    $('modalImg').src = card.img;
    $('modalImg').alt = card.title;
    $('modalTag').textContent = card.tag;
    $('modalTitle').textContent = card.title;
    $('modalSummary').textContent = card.summary;
    $('modalFoods').innerHTML = card.foods.map(function (i) { return '<li>' + i + '</li>'; }).join('');
    $('modalHabits').innerHTML = card.habits.map(function (i) { return '<li>' + i + '</li>'; }).join('');
    $('modalLimit').textContent = card.limit;
    currentModalPrompt = card.coachPrompt;
    show($('careModal'), true);
  }

  $('careGrid').addEventListener('click', function (e) {
    var viewBtn = e.target.closest('[data-view-care]');
    var askBtn = e.target.closest('[data-ask-care]');
    if (viewBtn) {
      var card = window.SehatData.careCards.find(function (c) { return c.id === viewBtn.dataset.viewCare; });
      if (card) openCareModal(card);
    } else if (askBtn) {
      var card2 = window.SehatData.careCards.find(function (c) { return c.id === askBtn.dataset.askCare; });
      if (card2) {
        switchTab('coach');
        sendCoachMessage(card2.coachPrompt, true);
      }
    }
  });

  $('modalClose').addEventListener('click', function () { show($('careModal'), false); });
  $('modalCloseBtn').addEventListener('click', function () { show($('careModal'), false); });
  $('careModal').addEventListener('click', function (e) {
    if (e.target === $('careModal')) show($('careModal'), false);
  });
  $('modalAskBtn').addEventListener('click', function () {
    show($('careModal'), false);
    if (currentModalPrompt) {
      switchTab('coach');
      sendCoachMessage(currentModalPrompt, true);
    }
  });

  // ── Dr. Pulse AI (Live Multi-Turn Voice Chat) ─────
  function showBusyBanner(text) {
    $('aiBusyText').textContent = text || 'AI is currently busy — the API rate limit has been reached. Please try again shortly.';
    show($('aiBusyBanner'), true);
  }

  function hideBusyBanner() {
    show($('aiBusyBanner'), false);
  }

  $('dismissBusyBtn').addEventListener('click', hideBusyBanner);

  function updateCoachContext() {
    if (state.calc && state.sehatNutrients) {
      $('coachContext').innerHTML = '<strong>Live context:</strong> ' +
        (state.calc.profile === 'senior' ? 'Senior 60+' : 'Adult') + ' &bull; ' +
        state.calc.target + ' kcal &bull; ' + state.sehatNutrients.pG + 'g P / ' +
        state.sehatNutrients.cG + 'g C / ' + state.sehatNutrients.fG + 'g F. Thali: ' + plateTotals.cal + ' kcal.';
    } else {
      $('coachContext').innerHTML = '<strong>Live context:</strong> Calculate your Sehat Plan first so Dr. Pulse AI can tailor advice to your exact targets.';
    }
  }

  function addChatBubble(role, text, sourceLabel, sources) {
    var box = $('chatMessages');
    var row = document.createElement('div');
    row.className = 'chat-row chat-row--' + role;

    var bubble = document.createElement('div');
    bubble.className = 'chat-bubble';
    bubble.textContent = text;
    row.appendChild(bubble);

    if (role === 'bot' && Array.isArray(sources) && sources.length) {
      var sBar = document.createElement('div');
      sBar.className = 'sources-bar';
      sources.forEach(function (src) {
        var a = document.createElement('a');
        a.className = 'source-pill';
        a.href = src.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = '🔗 ' + src.title;
        sBar.appendChild(a);
      });
      row.appendChild(sBar);
    }

    var meta = document.createElement('div');
    meta.className = 'chat-meta';
    var time = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    meta.textContent = (role === 'user' ? 'You' : (sourceLabel || 'Dr. Pulse AI')) + ' · ' + time;

    if (role === 'bot') {
      var replay = document.createElement('button');
      replay.type = 'button';
      replay.className = 'speak-mini';
      replay.textContent = '🔊 Listen';
      replay.addEventListener('click', function () { speakReply(text); });
      meta.appendChild(replay);
    }

    row.appendChild(meta);
    box.appendChild(row);
    box.scrollTop = box.scrollHeight;
  }

  function looksLikeHinglish(text) {
    var matches = (text || '').match(/\b(aaj|par|kya|hai|hain|nahi|haan|aap|hum|main|kaise|karo|karein|bhi|toh|agar|lekin|bahut|thoda|subah|raat|khana|paani|dawai|dard|sehat)\b/gi);
    return !!(matches && matches.length >= 2);
  }

  function speakReply(text) {
    if (!$('ttsToggle').checked) return;
    var stage = $('avatarStage');
    var hasDevanagari = /[\u0900-\u097F]/.test(text || '');
    var chosenLang = (hasDevanagari || looksLikeHinglish(text)) ? 'hi-IN' : ($('voiceLang').value || 'en-IN');
    window.SehatAssistant.speak(text, {
      lang: chosenLang,
      rate: parseFloat($('ttsRate').value) || 1.0,
      onStart: function () {
        stage.classList.add('speaking');
        $('coachStatus').textContent = 'Speaking…';
      },
      onEnd: function () {
        stage.classList.remove('speaking');
        if (!isListening) $('coachStatus').textContent = 'Ready to listen & help';
      }
    });
  }

  async function sendCoachMessage(text, autoSpeak) {
    var clean = (text || '').trim();
    if (!clean) return;
    addChatBubble('user', clean);
    $('coachStatus').textContent = 'Checking health guidance…';
    var res = await window.SehatAssistant.ask(clean, {
      calc: state.calc,
      nutrients: state.sehatNutrients,
      plateTotals: plateTotals
    });
    if (res.busy) {
      showBusyBanner(res.reply);
      $('coachStatus').textContent = 'AI is currently busy (limit reached)';
    } else if (res.status === 'ok') {
      hideBusyBanner();
      $('coachStatus').textContent = 'Ready to listen & help';
    } else {
      $('coachStatus').textContent = res.source || 'Ready';
    }
    addChatBubble('bot', res.reply, res.source, res.sources);
    if (autoSpeak !== false) speakReply(res.reply);
  }

  function initChatWelcome() {
    window.SehatAssistant.resetConversation();
    hideBusyBanner();
    $('chatMessages').innerHTML = '';
    var srcInfo = window.SehatAssistant.getKeySource();
    var welcome = srcInfo.key
      ? 'Hello! I am Dr. Pulse AI.\nYou can tap the microphone to speak or type your question below in English or Hindi. If you are asking about your parents, share their age and symptoms for tailored nutrition and care guidance.'
      : 'Hello! I am Dr. Pulse AI.\nPlease add your API key in config.js to enable live health consultations.';
    addChatBubble('bot', welcome, 'Dr. Pulse AI');
  }

  $('chatForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var val = $('chatInput').value;
    $('chatInput').value = '';
    sendCoachMessage(val, true);
  });

  qa('#promptChips button').forEach(function (btn) {
    btn.addEventListener('click', function () { sendCoachMessage(btn.dataset.prompt, true); });
  });

  $('clearChatBtn').addEventListener('click', function () {
    window.SehatAssistant.stopSpeaking();
    initChatWelcome();
  });

  $('ttsRate').addEventListener('input', function () {
    $('ttsRateLbl').textContent = parseFloat($('ttsRate').value).toFixed(2) + 'x';
  });

  function setListeningUI(on, keepStatus) {
    isListening = on;
    $('avatarStage').classList.toggle('listening', on);
    $('micBtn').classList.toggle('listening', on);
    $('inlineMicBtn').classList.toggle('listening', on);
    $('micBtnText').textContent = on ? 'Listening… Tap to Stop' : 'Tap to Speak';
    if (!keepStatus) {
      $('coachStatus').textContent = on ? 'Listening…' : 'Ready to listen & help';
    }
  }

  function getSpeechErrorMessage(errCode) {
    switch (errCode) {
      case 'not-allowed':
      case 'service-not-allowed':
        return 'Microphone access is blocked. Please allow mic permission in browser settings (HTTPS is required on mobile).';
      case 'audio-capture':
        return 'No microphone detected or it is in use by another app. Please check your audio settings.';
      case 'language-not-supported':
        return 'Selected voice language is not supported on this device. Try switching to English (India) or English (US).';
      case 'network':
        return 'Network error during voice recognition. Please check your internet connection.';
      case 'no-speech':
        return 'No speech detected — please tap the mic and speak clearly closer to your device.';
      case 'aborted':
        return 'Voice input stopped.';
      default:
        return 'Could not capture voice clearly — please try again or type your question.';
    }
  }

  function toggleVoice() {
    if (!window.isSecureContext) {
      $('coachStatus').textContent = 'Voice input on mobile requires HTTPS (or localhost). Please open via HTTPS or type your question below.';
      return;
    }
    if (!window.SehatAssistant.speechSupported()) {
      $('coachStatus').textContent = 'Voice input is not supported in this browser. Please use Chrome or Safari, or type your question below.';
      return;
    }
    if (isListening && activeRecognizer) {
      activeRecognizer.stop();
      return;
    }
    window.SehatAssistant.stopSpeaking();

    var speechHandled = false;
    var lastInterim = '';
    var hadSpeechError = false;

    activeRecognizer = window.SehatAssistant.createRecognizer($('voiceLang').value, {
      onStart: function () {
        speechHandled = false;
        lastInterim = '';
        hadSpeechError = false;
        setListeningUI(true);
      },
      onInterim: function (transcript) {
        lastInterim = transcript;
        $('coachStatus').textContent = 'Listening: "' + transcript + '"';
      },
      onResult: function (transcript) {
        if (transcript) {
          speechHandled = true;
          sendCoachMessage(transcript, true);
        }
      },
      onError: function (e) {
        hadSpeechError = true;
        $('coachStatus').textContent = getSpeechErrorMessage(e && e.error);
      },
      onEnd: function () {
        if (!speechHandled && !hadSpeechError && lastInterim) {
          speechHandled = true;
          sendCoachMessage(lastInterim, true);
        }
        setListeningUI(false, hadSpeechError);
      }
    });
    if (activeRecognizer) {
      try {
        activeRecognizer.start();
      } catch (e) {
        setListeningUI(false);
        $('coachStatus').textContent = 'Unable to start microphone — please tap again or type your question.';
      }
    }
  }

  $('micBtn').addEventListener('click', toggleVoice);
  $('inlineMicBtn').addEventListener('click', toggleVoice);

  if (!window.SehatAssistant.speechSupported()) {
    $('speechSupportNote').textContent = 'Voice input is unavailable in this browser. Text chat and audio playback remain available.';
  }

  // ── Boot ──────────────────────────────────────────
  loadState();
  applyEasyRead();
  applyProfileUI();
  applyUnitUI(false, state.unit);
  syncDietUI();
  renderFoods();
  renderPlate();
  renderCareCards();
  initChatWelcome();

  // Restore saved calculator inputs if present
  if (state.calc) {
    document.querySelector('input[name="gender"][value="' + state.calc.gender + '"]').checked = true;
    $('age').value = state.calc.age;
    $('weight').value = state.unit === 'metric'
      ? Math.round(state.calc.weightKg * 10) / 10
      : Math.round(state.calc.weightKg * 2.20462);
    if (state.unit === 'metric') {
      $('heightCm').value = Math.round(state.calc.heightCm);
    } else {
      var tIn = Math.round(state.calc.heightCm / 2.54);
      $('heightFt').value = Math.floor(tIn / 12);
      $('heightIn').value = tIn % 12;
    }
    $('activity').value = String(state.calc.activity);
    $('goal').value = String(state.calc.rate);
    var dir0 = window.SehatEngine.dirOf(state.calc.effectiveRate);
    if (dir0 !== 'maintain') setupSlider(dir0, null);
    renderResults();
  }
})();
