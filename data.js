/* SehatPulse Curated Indian Foods, Auto-Plans & Mom/Dad Care Library */

window.SehatData = {
  foods: [
    // Breakfast
    { id: 'poha-peanuts', name: 'Vegetable Poha with Peanuts', serve: '1 medium bowl (180g)', meal: 'breakfast', veg: true, senior: true, cal: 270, p: 6, c: 42, f: 9, fiber: 4, note: 'Light, easy on the stomach, great morning carbs.' },
    { id: 'moong-chilla', name: 'Moong Dal Chilla (2 pcs) + Mint Chutney', serve: '2 chillas (~160g)', meal: 'breakfast', veg: true, senior: true, cal: 260, p: 16, c: 34, f: 6, fiber: 7, note: 'High-protein, gentle veg breakfast.' },
    { id: 'besan-chilla', name: 'Besan Chilla with Paneer Stuffing', serve: '2 chillas', meal: 'breakfast', veg: true, senior: true, cal: 340, p: 20, c: 32, f: 14, fiber: 6, note: 'Filling savory protein start.' },
    { id: 'idli-sambar', name: 'Steamed Idli (3) + Veg Sambar', serve: '3 idlis + 1 bowl sambar', meal: 'breakfast', veg: true, senior: true, cal: 310, p: 10, c: 58, f: 4, fiber: 7, note: 'Fermented, super easy to digest.' },
    { id: 'ragi-dosa', name: 'Ragi Malt / Ragi Dosa (2 pcs)', serve: '1 serving', meal: 'breakfast', veg: true, senior: true, cal: 240, p: 8, c: 44, f: 3, fiber: 6, note: 'Rich in natural calcium for bone health.' },
    { id: 'oats-milk', name: 'Oats with Milk, Chia & Almonds', serve: '1 large bowl', meal: 'breakfast', veg: true, senior: true, cal: 330, p: 13, c: 44, f: 11, fiber: 8, note: 'Steady slow-release energy and soluble fiber.' },
    { id: 'eggs-toast', name: 'Boiled / Scrambled Eggs (3) + 2 Whole Wheat Toast', serve: '3 eggs + 2 slices', meal: 'breakfast', veg: false, senior: true, cal: 390, p: 24, c: 30, f: 18, fiber: 4, note: 'Complete protein + B12 + Vitamin D.' },
    { id: 'egg-whites-poha', name: 'Egg Bhurji (2 whole + 2 whites) + 1 Roti', serve: '1 plate', meal: 'breakfast', veg: false, senior: false, cal: 360, p: 28, c: 24, f: 16, fiber: 3, note: 'Lean muscle-focused breakfast.' },
    { id: 'paneer-paratha', name: 'Paneer Paratha (1) + Plain Curd', serve: '1 paratha + 100g dahi', meal: 'breakfast', veg: true, senior: false, cal: 390, p: 18, c: 40, f: 17, fiber: 4, note: 'Hearty high-calorie option for active days.' },
    { id: 'upma-veg', name: 'Sooji Upma with Vegetables & Curry Leaves', serve: '1 bowl (200g)', meal: 'breakfast', veg: true, senior: true, cal: 250, p: 7, c: 41, f: 6, fiber: 4, note: 'Warm, light morning meal.' },

    // Lunch / Dinner
    { id: 'moong-khichdi', name: 'Moong Dal Khichdi + 1 tsp Ghee', serve: '1 large bowl (300g)', meal: 'lunch', veg: true, senior: true, cal: 310, p: 13, c: 48, f: 7, fiber: 6, note: 'Classic gentle comfort meal for digestion & energy.' },
    { id: 'dal-tadka', name: 'Yellow Dal Tadka (Toor/Moong)', serve: '1 katori (200g)', meal: 'lunch', veg: true, senior: true, cal: 190, p: 11, c: 27, f: 4, fiber: 6, note: 'Everyday staple for fiber and plant protein.' },
    { id: 'rajma-chawal', name: 'Rajma + Steamed Rice', serve: '1 bowl rajma + 1 bowl rice', meal: 'lunch', veg: true, senior: false, cal: 430, p: 15, c: 76, f: 6, fiber: 10, note: 'Complete amino acid combo when paired with rice.' },
    { id: 'chana-masala', name: 'Chana / Chickpea Masala', serve: '1 bowl (200g)', meal: 'lunch', veg: true, senior: false, cal: 260, p: 13, c: 38, f: 6, fiber: 9, note: 'High fiber and steady glucose release.' },
    { id: 'paneer-bhurji', name: 'Paneer Bhurji / Grilled Paneer Tikka', serve: '100g paneer', meal: 'lunch', veg: true, senior: true, cal: 280, p: 19, c: 6, f: 20, fiber: 1, note: 'Great calcium + vegetarian protein anchor.' },
    { id: 'lowfat-paneer', name: 'Low-Fat Paneer Curry (Toned Milk)', serve: '120g paneer', meal: 'lunch', veg: true, senior: true, cal: 215, p: 24, c: 9, f: 9, fiber: 2, note: 'Leaner protein option for fat loss.' },
    { id: 'soya-chunks', name: 'Soya Chunks Bhurji / Pulao Curry', serve: '50g dry soya cooked', meal: 'lunch', veg: true, senior: false, cal: 210, p: 26, c: 18, f: 3, fiber: 6, note: 'Highest plant protein density per calorie.' },
    { id: 'tofu-stirfry', name: 'Tofu & Veg Stir Fry', serve: '150g tofu + veggies', meal: 'lunch', veg: true, senior: true, cal: 230, p: 19, c: 11, f: 12, fiber: 4, note: 'Light, cholesterol-free protein + calcium.' },
    { id: 'phulka-roti', name: 'Whole Wheat Phulka Roti (2 pcs)', serve: '2 medium rotis', meal: 'lunch', veg: true, senior: true, cal: 200, p: 6, c: 40, f: 1.5, fiber: 6, note: 'Clean everyday complex carb.' },
    { id: 'jowar-bhakri', name: 'Jowar / Bajra Roti (1 pc)', serve: '1 medium roti', meal: 'lunch', veg: true, senior: true, cal: 115, p: 3.5, c: 23, f: 1, fiber: 4, note: 'Gluten-free millet, gentle on blood sugar.' },
    { id: 'jeera-rice', name: 'Steamed Rice / Brown Rice (1 bowl)', serve: '150g cooked', meal: 'lunch', veg: true, senior: true, cal: 195, p: 4, c: 42, f: 1, fiber: 2, note: 'Easy to digest carbohydrate energy.' },
    { id: 'palak-dal', name: 'Palak (Spinach) Dal + Veg Sabzi', serve: '1 large bowl', meal: 'lunch', veg: true, senior: true, cal: 175, p: 10, c: 23, f: 4, fiber: 6, note: 'Iron, folate, and magnesium boost for fatigue.' },
    { id: 'grilled-chicken', name: 'Tandoori / Grilled Chicken Breast', serve: '150g cooked', meal: 'lunch', veg: false, senior: true, cal: 245, p: 44, c: 2, f: 6, fiber: 0, note: 'Lean, high-satiety muscle builder.' },
    { id: 'fish-curry', name: 'Light Indian Fish Curry (Rohu / Salmon)', serve: '140g fish', meal: 'lunch', veg: false, senior: true, cal: 260, p: 28, c: 6, f: 13, fiber: 1, note: 'Omega-3 fats help calm joint inflammation.' },
    { id: 'egg-curry', name: 'Boiled Egg Curry (2 eggs)', serve: '2 eggs + light gravy', meal: 'lunch', veg: false, senior: true, cal: 230, p: 14, c: 8, f: 15, fiber: 2, note: 'Easy, budget-friendly protein for lunch/dinner.' },
    { id: 'daliya-veg', name: 'Vegetable Daliya (Broken Wheat)', serve: '1 bowl (250g)', meal: 'lunch', veg: true, senior: true, cal: 220, p: 7, c: 41, f: 3, fiber: 6, note: 'Very gentle dinner option for seniors.' },

    // Snacks & Drinks
    { id: 'dahi-bowl', name: 'Plain Curd / Dahi (Roasted Jeera)', serve: '1 bowl (150g)', meal: 'snack', veg: true, senior: true, cal: 95, p: 5.5, c: 7, f: 5, fiber: 0, note: 'Probiotics for gut comfort + calcium.' },
    { id: 'greek-yogurt', name: 'Greek Yogurt / Hung Curd + Berries', serve: '150g bowl', meal: 'snack', veg: true, senior: true, cal: 145, p: 15, c: 12, f: 4, fiber: 2, note: 'High protein, smooth & refreshing.' },
    { id: 'haldi-doodh', name: 'Warm Haldi Doodh (Turmeric Milk, Pinch Black Pepper)', serve: '1 cup (200ml toned)', meal: 'snack', veg: true, senior: true, cal: 135, p: 7, c: 11, f: 7, fiber: 0, note: 'Soothing night drink for joints & better sleep.' },
    { id: 'chaas', name: 'Masala Chaas / Buttermilk', serve: '1 tall glass (250ml)', meal: 'snack', veg: true, senior: true, cal: 55, p: 3.5, c: 6, f: 1.5, fiber: 0, note: 'Hydrates, cools digestion, adds electrolytes.' },
    { id: 'makhana', name: 'Roasted Makhana (Fox Nuts)', serve: '1 large bowl (30g)', meal: 'snack', veg: true, senior: true, cal: 110, p: 3, c: 22, f: 0.5, fiber: 2, note: 'Crunchy, low-calorie, magnesium-rich snack.' },
    { id: 'roasted-chana', name: 'Roasted Chana (Black Chickpeas)', serve: '40g handful', meal: 'snack', veg: true, senior: false, cal: 150, p: 8, c: 24, f: 2, fiber: 6, note: 'Travel-friendly high-protein crunch.' },
    { id: 'nuts-soaked', name: 'Soaked Almonds (6) + Walnuts (2 halves) + Til (1 tsp)', serve: '1 small bowl', meal: 'snack', veg: true, senior: true, cal: 155, p: 5, c: 5, f: 14, fiber: 3, note: 'Omega-3 + calcium + Vitamin E for joints & brain.' },
    { id: 'whey-shake', name: 'Whey / Plant Protein Shake (Water/Milk)', serve: '1 scoop (30g)', meal: 'snack', veg: true, senior: false, cal: 130, p: 24, c: 3, f: 2, fiber: 0, note: 'Fastest way to close a protein gap.' },
    { id: 'fruit-sprouts', name: 'Steamed Moong Sprouts Chaat', serve: '1 bowl (120g)', meal: 'snack', veg: true, senior: true, cal: 145, p: 9, c: 24, f: 1, fiber: 6, note: 'Lightly steamed is easier on digestion than raw.' },
    { id: 'banana-pb', name: 'Banana (1) + Peanut Butter (1 tbsp)', serve: '1 serving', meal: 'snack', veg: true, senior: true, cal: 200, p: 5, c: 30, f: 8, fiber: 4, note: 'Quick potassium + energy boost against cramps.' }
  ],

  autoPlans: {
    vegBalanced: ['oats-milk', 'nuts-soaked', 'dal-tadka', 'lowfat-paneer', 'phulka-roti', 'dahi-bowl', 'makhana', 'moong-khichdi', 'chaas'],
    highProtein: ['moong-chilla', 'whey-shake', 'soya-chunks', 'jeera-rice', 'greek-yogurt', 'roasted-chana', 'grilled-chicken', 'phulka-roti', 'palak-dal'],
    seniorGentle: ['idli-sambar', 'nuts-soaked', 'moong-khichdi', 'palak-dal', 'dahi-bowl', 'chaas', 'makhana', 'daliya-veg', 'haldi-doodh', 'ragi-dosa']
  },

  careCards: [
    {
      id: 'joints',
      category: 'joints',
      tag: 'Joint Pain & Stiffness',
      title: 'Knee, Back & Joint Comfort',
      img: 'assets/joint-care.jpg',
      summary: 'Chronic inflammation, weaker supporting muscles, and low vitamin D often make knees and joints ache more with age. Anti-inflammatory Indian foods plus gentle movement help over time.',
      foods: [
        'Warm Haldi Doodh (turmeric + a pinch of black pepper boosts absorption)',
        'Soaked walnuts, flaxseed (alsi), chia seeds, or fatty fish for omega-3',
        'Fresh ginger (adrak) in tea or dal for soothing warmth',
        'Adequate protein (dal, paneer, curd, eggs) to strengthen knee muscles'
      ],
      habits: [
        '10–15 minutes of morning sun exposure for Vitamin D',
        'Gentle seated leg lifts & ankle rotations before standing up',
        'Apply a warm compress for stiff morning joints',
        'Wear cushioned walking shoes instead of flat thin slippers'
      ],
      limit: 'Deep-fried snacks, excess sugar, very salty pickles/papad, and long hours sitting without stretching.',
      coachPrompt: 'My mom has knee joint pain and morning stiffness. What Indian foods, gentle exercises, and daily habits can help her?'
    },
    {
      id: 'energy',
      category: 'energy',
      tag: 'Low Energy & Fatigue',
      title: 'Beat Tiredness & Weakness',
      img: 'assets/energy-vitality.jpg',
      summary: 'Daily fatigue in parents often comes from eating too little protein, skipping meals, low hydration, low iron/B12/Vitamin D, or long gaps between breakfast and lunch.',
      foods: [
        'Balanced breakfast within 1 hour of waking (moong chilla, idli, oats, or eggs)',
        'Iron + folate rich palak dal, ragi, dates (1–2), and beetroot',
        'Vitamin B12 sources (milk, curd, paneer, eggs, fish — ask doctor if supplementing)',
        'Small frequent snacks like roasted makhana, banana + peanut butter, or fruit'
      ],
      habits: [
        '15–20 minute pleasant morning walk in daylight to wake up circulation',
        'Avoid lying down immediately after lunch; sit upright 20 min',
        'Check Hb (iron), Vitamin B12, Vitamin D, and Thyroid if fatigue lasts weeks',
        'Keep dinner light and 2 hours before bedtime for fresher mornings'
      ],
      limit: 'Strong tea/coffee on an empty stomach, heavy refined maida lunches, and skipping dinner out of low appetite.',
      coachPrompt: 'My dad feels very low energy and tired during the day. Give a simple daily routine and Indian food plan.'
    },
    {
      id: 'bones',
      category: 'bones',
      tag: 'Bone Strength & Calcium',
      title: 'Stronger Bones After 55',
      img: 'assets/bone-health.jpg',
      summary: 'Bone density naturally declines with age — especially for women after menopause. Pairing daily calcium foods with sunlight/Vitamin D and light weight-bearing walks protects bones.',
      foods: [
        'Ragi (finger millet) porridge, dosa, or roti — top plant calcium source',
        'Plain curd/dahi, toned milk, paneer, and buttermilk (chaas)',
        '1 tsp toasted white sesame seeds (til) daily over salad or roti',
        'Soaked almonds and leafy greens like methi, palak, and moringa (sahjan)'
      ],
      habits: [
        '15–20 minutes morning sunlight on arms/face before 10 AM',
        'Gentle wall push-ups or light chair squats to signal bones to stay strong',
        'Keep bathroom & hallway lighting bright with non-slip mats to prevent falls',
        'Discuss Vitamin D3 & calcium blood levels during annual check-ups'
      ],
      limit: 'Excessive tea right after meals (tannins reduce iron/calcium absorption) and very high sodium.',
      coachPrompt: 'How can Mom get enough calcium and Vitamin D naturally with Indian vegetarian foods for bone strength?'
    },
    {
      id: 'digestion',
      category: 'digestion',
      tag: 'Digestion & Acidity',
      title: 'Light Stomach & Less Gas',
      img: 'assets/digestive-care.jpg',
      summary: 'Digestive enzymes slow down gently with age, making heavy, oily, or late-night food trigger gas, bloating, acidity, or constipation.',
      foods: [
        'Warm yellow moong dal khichdi with 1 tsp ghee for easy digestion',
        'Plain curd or roasted jeera chaas after lunch for natural probiotics',
        'Warm ginger-tulsi or ajwain-saunf water after heavy meals',
        'Soft cooked vegetables (lauki, tori, tinda), oats, papaya, and soaked raisins'
      ],
      habits: [
        'Eat slowly and chew well — reduces gas more than most people realize',
        '10-minute slow stroll after dinner (shatpavli)',
        'Leave a 2-hour gap between dinner and lying down',
        'Steaming moong sprouts makes them much gentler than raw sprouts'
      ],
      limit: 'Late spicy dinners, excess red chili/oil, carbonated sodas, and eating too many raw cruciferous veggies at night.',
      coachPrompt: 'Parents often get gas, bloating, and acidity after dinner. Suggest gentle Indian dinner swaps and habits.'
    },
    {
      id: 'sleep',
      category: 'sleep',
      tag: 'Sleep & Hydration',
      title: 'Restful Sleep & Steady Hydration',
      img: 'assets/indian-thali.jpg',
      summary: 'Older adults naturally feel less thirsty, leading to mild dehydration, dizziness, headaches, and nighttime leg cramps that break deep sleep.',
      foods: [
        'Warm haldi doodh or plain warm milk 45–60 min before sleep',
        'Banana or handful of pumpkin/sunflower seeds for magnesium & potassium',
        'Water-rich foods: cucumber, watermelon, coconut water (if sugar permits), soups',
        'Pinch of rock salt & lemon in afternoon water on hot days (check BP first)'
      ],
      habits: [
        'Keep a marked water bottle nearby and sip every hour instead of gulping late',
        'No tea/coffee after 4 PM to protect sleep quality',
        'Dim bright phone/TV screens 30 minutes before bedtime',
        'Gentle calf stretches before sleep to prevent night leg cramps'
      ],
      limit: 'Large cups of water right before bed (wakes them up), excess evening caffeine, and salty packaged snacks.',
      coachPrompt: 'My parents forget to drink water and wake up with leg cramps or poor sleep. How can we fix this gently?'
    },
    {
      id: 'muscle',
      category: 'energy',
      tag: 'Balance & Muscle Care',
      title: 'Protect Strength & Stability',
      img: 'assets/indian-thali.jpg',
      summary: 'Gradual muscle loss after 50 affects stair climbing, balance, and confidence. Spreading moderate protein across breakfast, lunch, and dinner helps preserve daily independence.',
      foods: [
        'Aim for a palm-sized protein at every meal (dal + curd, paneer, eggs, or fish)',
        'Soft easy-to-chew options: paneer bhurji, moong chilla, egg bhurji, curd bowls',
        'Pair dal with roti or rice for a complete amino acid profile',
        'Keep small protein snacks handy when appetite is low'
      ],
      habits: [
        'Sit-to-stand practice from a sturdy chair (2 sets of 8–10 slow reps)',
        'Single-leg balance holding a kitchen counter for 15–20 seconds each side',
        'Light resistance band pulls or water-bottle arm curls 3x/week',
        'Never skip breakfast protein — morning is when muscles respond best'
      ],
      limit: 'All-carb meals like plain tea + biscuits for breakfast or only rice + pickle for lunch.',
      coachPrompt: 'How much protein do Mom and Dad need daily to keep leg strength and balance, in easy Indian meals?'
    }
  ]
};
