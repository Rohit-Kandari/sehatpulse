/* SehatPulse Daily Nutrition Engine
   Bodyweight-first Mifflin-St Jeor calculation engine with Senior 60+ care guidance. */

window.SehatEngine = (function () {
  'use strict';

  var KCAL_PER_KG = 7700;
  var FLOOR = { female: 1200, male: 1500 };

  var P_GKG = {
    balanced:    { lose: 2.0, maintain: 1.8, gain: 1.8 },
    lowfat:      { lose: 2.0, maintain: 1.8, gain: 1.8 },
    lowcarb:     { lose: 2.0, maintain: 1.8, gain: 1.8 },
    highprotein: { lose: 2.4, maintain: 2.2, gain: 2.2 }
  };

  // Gentle protein targets for Senior 60+ (helps preserve muscle without overwhelming appetite)
  var P_GKG_SENIOR = {
    balanced:    { lose: 1.4, maintain: 1.25, gain: 1.3 },
    lowfat:      { lose: 1.4, maintain: 1.25, gain: 1.3 },
    lowcarb:     { lose: 1.4, maintain: 1.25, gain: 1.3 },
    highprotein: { lose: 1.6, maintain: 1.5,  gain: 1.5 }
  };

  var F_GKG = { balanced: 0.9, lowfat: 0.7, lowcarb: 0.9, highprotein: 0.8 };

  var P_MIN_GKG = 1.6;
  var P_MAX_G = 220;
  var F_BAND = { min: 0.7, max: 1.0 };
  var F_PCT = { min: 0.20, max: 0.35 };
  var F_SOFT_GKG = 0.6;
  var F_HARD_G = { male: 50, female: 40 };
  var C_MIN_G = 25;
  var LC_MAX_G = 100;
  var LC_MAX_PCT = 0.20;
  var CS_MIN = 5, CS_MAX = 90;

  function dirOf(rate) {
    return rate < 0 ? 'lose' : (rate > 0 ? 'gain' : 'maintain');
  }

  function referenceWeight(weightKg, heightCm) {
    var m = (heightCm || 0) / 100;
    if (!m) return weightKg;
    var bmi = weightKg / (m * m);
    if (bmi <= 30) return weightKg;
    var w25 = 25 * m * m;
    return w25 + 0.4 * (weightKg - w25);
  }

  function bmiCategory(bmi) {
    if (bmi < 18.5) return 'Underweight';
    if (bmi < 25) return 'Healthy';
    if (bmi < 30) return 'Overweight';
    return 'Obese';
  }

  function calculateCalories(input) {
    var gender = input.gender;
    var age = input.age;
    var weightKg = input.weightKg;
    var heightCm = input.heightCm;
    var activity = input.activity;
    var rate = input.rate;
    var profile = input.profile || 'adult';

    var bmr = gender === 'male'
      ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
      : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
    var tdee = Math.round(bmr * activity);

    // Gentle safety limit for Senior 60+ mode (avoid aggressive deficits)
    var effectiveRate = rate;
    var seniorRateCapped = false;
    if (profile === 'senior' && rate < -0.5) {
      effectiveRate = -0.5;
      seniorRateCapped = true;
    }

    var rawTarget = Math.round(tdee + effectiveRate * KCAL_PER_KG / 7);
    var floor = FLOOR[gender];
    var target = rawTarget;
    var floored = false;
    if (effectiveRate < 0 && target < floor) {
      target = floor;
      floored = true;
    }

    var actualRate = (target - tdee) * 7 / KCAL_PER_KG;
    var noDeficit = effectiveRate < 0 && actualRate > -0.05;
    if (noDeficit) {
      target = tdee;
      actualRate = 0;
    }

    var refW = referenceWeight(weightKg, heightCm);
    var hM = heightCm / 100;
    var bmi = weightKg / (hM * hM);

    return {
      gender: gender,
      age: age,
      weightKg: weightKg,
      heightCm: heightCm,
      activity: activity,
      rate: rate,
      effectiveRate: effectiveRate,
      seniorRateCapped: seniorRateCapped,
      actualRate: actualRate,
      profile: profile,
      bmr: Math.round(bmr),
      tdee: tdee,
      rawTarget: rawTarget,
      target: target,
      floor: floor,
      floored: floored,
      noDeficit: noDeficit,
      refW: refW,
      adjusted: refW < weightKg - 0.5,
      bmi: bmi,
      bmiLabel: bmiCategory(bmi),
      fiberG: Math.round((target / 1000) * 14),
      waterL: Number(((profile === 'senior' ? 0.03 : 0.035) * weightKg).toFixed(1))
    };
  }

  function computeNutrients(calc, diet, customPct) {
    var fHardG = F_HARD_G[calc.gender];
    var fFloorG = Math.max(F_SOFT_GKG * calc.refW, fHardG);

    if (diet === 'custom') {
      var pG = Math.max(0, Math.round(calc.target * customPct.p / 400));
      var cEx = calc.target * customPct.c / 400;
      var fEx = calc.target * customPct.f / 900;
      var pick = null;
      [Math.floor(fEx), Math.ceil(fEx)].forEach(function (fR) {
        [Math.floor(cEx), Math.ceil(cEx)].forEach(function (cR) {
          var d = Math.abs(pG * 4 + cR * 4 + fR * 9 - calc.target);
          if (!pick || d < pick.d) pick = { c: Math.max(0, cR), f: Math.max(0, fR), d: d };
        });
      });
      return {
        custom: true,
        pG: pG, cG: pick.c, fG: pick.f,
        pCal: pG * 4, cCal: pick.c * 4, fCal: pick.f * 9,
        pPct: customPct.p, cPct: customPct.c, fPct: customPct.f,
        pFrac: customPct.p / 100, cFrac: customPct.c / 100, fFrac: customPct.f / 100,
        fHardG: fHardG, fFloorG: Math.round(fFloorG),
        refW: calc.refW, adjusted: calc.adjusted
      };
    }

    var dir = dirOf(calc.effectiveRate);
    var table = calc.profile === 'senior' ? P_GKG_SENIOR : P_GKG;
    var pPerKg = table[diet][dir];
    var minGkg = calc.profile === 'senior' ? 1.1 : P_MIN_GKG;

    var pIdeal = pPerKg * calc.refW;
    var pG2 = Math.min(pIdeal, P_MAX_G);
    var pCapped = pIdeal > P_MAX_G;
    var pMinG = Math.min(minGkg * calc.refW, pG2);

    var fFloored = false;
    var pTrimmed = false;
    var lcCapped = false;

    var fG = F_GKG[diet] * calc.refW;
    fG = Math.max(F_BAND.min * calc.refW, Math.min(F_BAND.max * calc.refW, fG));
    fG = Math.max(F_PCT.min * calc.target / 9, Math.min(F_PCT.max * calc.target / 9, fG));
    if (fG < fFloorG) { fG = fFloorG; fFloored = true; }

    var cG = (calc.target - 4 * pG2 - 9 * fG) / 4;
    var lcCap = Math.min(LC_MAX_G, LC_MAX_PCT * calc.target / 4);
    if (diet === 'lowcarb' && cG > lcCap) {
      cG = lcCap;
      fG = (calc.target - 4 * pG2 - 4 * cG) / 9;
      lcCapped = true;
    }

    var need = (C_MIN_G - cG) * 4;
    if (need > 0) {
      var slack = Math.max(0, fG - fHardG) * 9;
      var take = Math.min(need, slack);
      fG -= take / 9; need -= take;
      if (fG <= fFloorG + 0.01) fFloored = true;
    }
    if (need > 0) {
      var slackP = Math.max(0, pG2 - pMinG) * 4;
      var takeP = Math.min(need, slackP);
      if (takeP > 0) { pG2 -= takeP / 4; pTrimmed = true; }
    }

    cG = (calc.target - 4 * pG2 - 9 * fG) / 4;
    if (cG < 0) {
      fG = Math.max(fHardG, Math.min(fG, (calc.target - 4 * pG2 * 0.8) / 9));
      pG2 = Math.max(0, (calc.target - 9 * fG) / 4);
      cG = 0; pTrimmed = true; fFloored = true;
    }

    var pR = Math.max(0, Math.round(pG2));
    var best = null;
    [Math.floor(fG), Math.ceil(fG)].forEach(function (fR0) {
      var fR = Math.max(0, fR0);
      if (fR + 0.5 < fHardG && fG >= fHardG) return;
      var cEx2 = (calc.target - 4 * pR - 9 * fR) / 4;
      [Math.floor(cEx2), Math.ceil(cEx2)].forEach(function (cR0) {
        var cR = Math.max(0, cR0);
        var drift = Math.abs(4 * pR + 4 * cR + 9 * fR - calc.target);
        if (!best || drift < best.drift) best = { p: pR, c: cR, f: fR, drift: drift };
      });
    });
    if (!best) best = { p: pR, c: Math.max(0, Math.round(cG)), f: Math.max(0, Math.round(fG)) };

    var pCal = best.p * 4;
    var cCal = best.c * 4;
    var fCal = best.f * 9;
    var tot = pCal + cCal + fCal || 1;
    var pPct = Math.round((pCal / tot) * 100);
    var fPct = Math.round((fCal / tot) * 100);
    var cPct = Math.max(0, 100 - pPct - fPct);

    return {
      custom: false,
      pG: best.p, cG: best.c, fG: best.f,
      pCal: pCal, cCal: cCal, fCal: fCal,
      pPct: pPct, cPct: cPct, fPct: fPct,
      pFrac: pCal / tot, cFrac: cCal / tot, fFrac: fCal / tot,
      pPerKg: pPerKg, pCapped: pCapped, pTrimmed: pTrimmed,
      fHardG: fHardG, fFloorG: Math.round(fFloorG), fFloored: fFloored,
      lcCapped: lcCapped, refW: calc.refW, adjusted: calc.adjusted, dir: dir,
      profile: calc.profile
    };
  }

  function explainSplit(m, diet) {
    if (m.custom) {
      var msg = ['Custom percentage split.'];
      var pSafe = Math.round(P_MIN_GKG * m.refW);
      if (m.fG < m.fHardG) msg.push('Note: fat is under the ' + m.fHardG + 'g hormone-health floor.');
      if (m.pG < pSafe) msg.push('Note: protein is under ~' + pSafe + 'g for adult muscle support.');
      if (msg.length === 1) msg.push('Balanced within healthy protein and fat guardrails.');
      return msg.join(' ');
    }
    var parts = [];
    if (m.profile === 'senior') {
      parts.push('Senior 60+ mode sets easy-to-hit protein (' + m.pPerKg.toFixed(2) + ' g/kg) to help protect strength and mobility without overloading meals.');
    } else {
      parts.push('Protein is anchored to body weight (' + m.pPerKg.toFixed(1) + ' g/kg) so it stays protective even when calories drop.');
    }
    if (m.adjusted) parts.push('Uses adjusted reference weight (' + Math.round(m.refW) + ' kg) since BMI is over 30.');
    if (diet === 'lowcarb' && m.lcCapped) parts.push('Carbs are capped at ' + m.cG + 'g and fat takes the remaining calories.');
    else if (m.fFloored && !m.pTrimmed) parts.push('Fat is held at its ' + m.fFloorG + 'g healthy minimum, and carbs fill the rest.');
    else parts.push('Fat stays inside a healthy range and carbs fuel the remaining calories.');
    return parts.join(' ');
  }

  function rebalanceCustom(current, key, value) {
    var others = ['p', 'c', 'f'].filter(function (k) { return k !== key; });
    var v = Math.max(CS_MIN, Math.min(CS_MAX, Math.round(value)));
    var rem = 100 - v;
    var b = current[others[0]], c = current[others[1]];
    var sum = b + c;
    var nb = Math.round(sum > 0 ? rem * (b / sum) : rem / 2);
    var nc = rem - nb;
    if (nb < CS_MIN) { nb = CS_MIN; nc = rem - nb; }
    if (nc < CS_MIN) { nc = CS_MIN; nb = rem - nc; }
    if (nb > CS_MAX) { nb = CS_MAX; nc = rem - nb; }
    if (nc > CS_MAX) { nc = CS_MAX; nb = rem - nc; }
    var out = { p: current.p, c: current.c, f: current.f };
    out[key] = v;
    out[others[0]] = nb;
    out[others[1]] = nc;
    return out;
  }

  return {
    KCAL_PER_KG: KCAL_PER_KG,
    dirOf: dirOf,
    calculateCalories: calculateCalories,
    computeNutrients: computeNutrients,
    explainSplit: explainSplit,
    rebalanceCustom: rebalanceCustom
  };
})();
