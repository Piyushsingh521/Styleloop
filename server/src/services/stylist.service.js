import { env } from '../config/env.js';

const OCCASION_KEYWORDS = {
  Interview: ['interview', 'job', 'internship', 'corporate', 'office', 'formal', 'presentation', 'meeting', 'business'],
  Presentation: ['presentation', 'seminar', 'conference', 'pitch', 'college presentation'],
  Wedding: ['wedding', 'marriage', 'shaadi', 'sangeet', 'reception', 'traditional', 'ethnic', 'festive', 'ceremony', 'kurta', 'saree', 'lehenga'],
  Party: ['party', 'club', 'night out', 'rooftop', 'cocktail', 'date', 'dinner', 'birthday', 'farewell'],
  Travel: ['travel', 'trip', 'vacation', 'flight', 'road trip', 'weekend', 'hiking', 'mountain', 'airport'],
  Casual: ['casual', 'everyday', 'brunch', 'coffee', 'campus', 'college', 'hangout']
};

const COLOR_WORDS = ['black', 'white', 'navy', 'blue', 'olive', 'green', 'beige', 'cream', 'maroon', 'red', 'grey', 'gray', 'brown', 'pink', 'emerald', 'champagne'];
const GARMENT_WORDS = ['blazer', 'shirt', 'trousers', 'pants', 'jeans', 'dress', 'jacket', 'sneakers', 'loafers', 'sweater', 'hoodie', 'coat', 'trench', 'kurta', 'saree', 'lehenga', 'chinos'];

function detectOccasion(text) {
  const lower = text.toLowerCase();
  for (const [occasion, keywords] of Object.entries(OCCASION_KEYWORDS)) {
    if (keywords.some((kw) => lower.includes(kw))) return occasion;
  }
  return 'Smart Casual';
}

function extractRequestedItem(text) {
  const lower = text.toLowerCase();
  return {
    color: COLOR_WORDS.find((c) => lower.includes(c)) || null,
    garment: GARMENT_WORDS.find((g) => lower.includes(g)) || null
  };
}

function computeCompatibility(product, wardrobe) {
  const complementary = wardrobe.filter((w) =>
    product.complementsWith?.some((c) => w.name.toLowerCase().includes(c.toLowerCase().split(' ')[0]))
  );
  const baseScore = complementary.length > 0 ? 75 + Math.min(20, complementary.length * 10) : 70;
  const compatibilityScore = Math.min(98, baseScore);
  const unlockedOutfitsCount = Math.max(1, complementary.length);
  const compatibilitySummary =
    complementary.length > 0
      ? `${compatibilityScore}% Closet Match — unlocks ${unlockedOutfitsCount} new outfit${unlockedOutfitsCount > 1 ? 's' : ''} with your ${complementary.map((c) => c.name).join(', ')}`
      : `${compatibilityScore}% Closet Match — pairs cleanly with your existing basics`;

  return {
    compatibilityScore,
    unlockedOutfitsCount,
    compatibilitySummary,
    complementaryItems: complementary
  };
}

export async function analyzeGarmentMetadata({ filename = '', nameHint = '' }) {
  const combined = `${nameHint} ${filename}`.toLowerCase();
  const color = COLOR_WORDS.find((c) => combined.includes(c)) || 'Black';
  const garment = GARMENT_WORDS.find((g) => combined.includes(g)) || 'Top';

  let category = 'Tops';
  let style = 'Smart Casual';
  let occasions = ['Casual', 'Work'];

  if (['blazer', 'jacket', 'coat', 'trench'].includes(garment)) {
    category = 'Outerwear';
    style = garment === 'blazer' ? 'Formal' : 'Casual';
    occasions = garment === 'blazer' ? ['Interview', 'Presentation', 'Work', 'Formal'] : ['Casual', 'Travel', 'Party'];
  } else if (['trousers', 'pants', 'jeans', 'chinos'].includes(garment)) {
    category = 'Bottoms';
    style = garment === 'trousers' ? 'Formal' : 'Casual';
    occasions = garment === 'trousers' ? ['Interview', 'Work', 'Formal', 'Party'] : ['Casual', 'Travel', 'Weekend'];
  } else if (garment === 'dress') {
    category = 'Dresses';
    style = 'Chic';
    occasions = ['Party', 'Date Night', 'Dinner', 'Farewell'];
  } else if (['sneakers', 'loafers'].includes(garment)) {
    category = 'Footwear';
    style = garment === 'loafers' ? 'Formal' : 'Casual';
    occasions = garment === 'loafers' ? ['Interview', 'Work', 'Formal'] : ['Casual', 'Travel', 'Party'];
  } else if (['kurta', 'saree', 'lehenga'].includes(garment)) {
    category = 'Traditional';
    style = 'Traditional';
    occasions = ['Wedding', 'Festive', 'Traditional'];
  }

  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  return {
    name: nameHint?.trim() || `${cap(color)} ${cap(garment)}`,
    category,
    garmentType: cap(garment),
    color: cap(color),
    pattern: combined.includes('denim') ? 'Denim' : combined.includes('stripe') ? 'Striped' : 'Solid',
    style,
    occasions,
    season: ['All-Season']
  };
}

async function tryLLMDecision({ prompt, wardrobe, catalog, profile, budgetMax, weather }) {
  if (!env.geminiApiKey && !env.openaiApiKey) return null;

  const systemPrompt = `You are StyleLoop AI, a wardrobe-first personal stylist and intentional shopping engine.
Evaluate the user's EXISTING wardrobe first, then decide:
- "REWEAR": Existing wardrobe already has a complete, suitable outfit.
- "RESTYLE": Existing wardrobe has suitable garments that can be remixed into fresh outfits.
- "PURCHASE": Genuine wardrobe gap detected for this occasion.

Return ONLY valid JSON:
{
  "occasion": "string",
  "decision": "REWEAR" | "RESTYLE" | "PURCHASE",
  "confidence": 0.0-1.0,
  "headline": "string",
  "explanation": "2-3 sentences referencing their actual garments",
  "missingItems": ["string"],
  "outfits": [{ "title": "string", "vibe": "string", "itemIds": ["id"], "stylingTip": "string" }],
  "recommendedProductIds": ["catalog ids if PURCHASE, else []"]
}`;

  const payload = JSON.stringify({
    requirement: prompt,
    budgetMax,
    weather,
    profile: { preferredStyles: profile.preferredStyles, favoriteColors: profile.favoriteColors, comfortNotes: profile.comfortNotes },
    wardrobe: wardrobe.map(({ id, name, category, garmentType, color, style, occasions }) => ({ id, name, category, garmentType, color, style, occasions })),
    catalog: catalog.map(({ id, name, category, color, style, occasions, price }) => ({ id, name, category, color, style, occasions, price }))
  });

  try {
    if (env.openaiApiKey) {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.openaiApiKey}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: payload }]
        })
      });
      if (!resp.ok) return null;
      const data = await resp.json();
      return JSON.parse(data.choices[0].message.content);
    }

    if (env.geminiApiKey) {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${env.geminiApiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\nINPUT:\n${payload}` }] }],
            generationConfig: { responseMimeType: 'application/json' }
          })
        }
      );
      if (!resp.ok) return null;
      const data = await resp.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      return text ? JSON.parse(text) : null;
    }
  } catch {
    return null;
  }
  return null;
}

export async function runDecisionEngine({ prompt, wardrobe, catalog, profile, budgetMax, weather = null }) {
  const effectiveBudget = Number(budgetMax) || profile.budgetMax || 150;
  const occasion = detectOccasion(prompt);
  const requested = extractRequestedItem(prompt);

  const llmResult = await tryLLMDecision({ prompt, wardrobe, catalog, profile, budgetMax: effectiveBudget, weather });
  const itemMap = new Map([
    ...wardrobe.map((w) => [w.id, { ...w, source: 'wardrobe' }]),
    ...catalog.map((c) => [c.id, { ...c, source: 'catalog' }])
  ]);

  if (llmResult && Array.isArray(llmResult.outfits) && llmResult.outfits.length > 0) {
    return {
      occasion: llmResult.occasion || occasion,
      decision: llmResult.decision,
      confidence: llmResult.confidence || 0.9,
      headline: llmResult.headline,
      explanation: llmResult.explanation,
      missingItems: llmResult.missingItems || [],
      weather,
      outfits: llmResult.outfits.map((o, idx) => ({
        id: `outfit-${idx + 1}`,
        title: o.title,
        vibe: o.vibe,
        stylingTip: o.stylingTip,
        items: (o.itemIds || []).map((id) => itemMap.get(id)).filter(Boolean)
      })),
      recommendedProducts: (llmResult.recommendedProductIds || [])
        .map((id) => catalog.find((c) => c.id === id))
        .filter(Boolean)
        .filter((p) => p.price <= effectiveBudget)
        .map((p) => ({ ...p, ...computeCompatibility(p, wardrobe) })),
      engineMode: env.openaiApiKey ? 'openai' : 'gemini'
    };
  }

  // Deterministic Wardrobe-First Fallback Engine
  const matchingWardrobe = wardrobe.filter((item) =>
    item.occasions.some((occ) => occ.toLowerCase() === occasion.toLowerCase() || prompt.toLowerCase().includes(occ.toLowerCase()))
  );
  const hasTraditional = wardrobe.some((w) => w.category === 'Traditional');
  const isTraditionalNeed =
    occasion === 'Wedding' ||
    ['traditional', 'ethnic', 'kurta', 'saree', 'lehenga'].some((kw) => prompt.toLowerCase().includes(kw));

  if ((isTraditionalNeed && !hasTraditional) || matchingWardrobe.length < 2) {
    const budgetCatalog = catalog.filter((p) => p.price <= effectiveBudget);
    const matchedCatalog = (budgetCatalog.length > 0 ? budgetCatalog : catalog)
      .filter(
        (p) =>
          p.occasions.some((occ) => occ.toLowerCase() === occasion.toLowerCase()) ||
          (requested.garment && p.garmentType.toLowerCase().includes(requested.garment)) ||
          (isTraditionalNeed && p.category === 'Traditional')
      )
      .slice(0, 3);

    const selected = (matchedCatalog.length > 0 ? matchedCatalog : budgetCatalog.slice(0, 3)).map((p) => ({
      ...p,
      ...computeCompatibility(p, wardrobe)
    }));

    return {
      occasion,
      decision: 'PURCHASE',
      confidence: 0.92,
      headline: `Genuine Wardrobe Gap Detected for ${occasion}`,
      explanation: `Your digital wardrobe (${wardrobe.length} items) does not currently cover a ${occasion.toLowerCase()} dress code. Here are ${selected.length} options under $${effectiveBudget} scored for closet compatibility and ready for Clothsy Virtual Try-On.`,
      missingItems: [isTraditionalNeed ? 'Traditional / Festive Outfit' : `${occasion} Statement Piece`],
      weather,
      outfits: selected.map((prod, idx) => ({
        id: `outfit-${idx + 1}`,
        title: `${prod.name} Look`,
        vibe: `${prod.style} • ${prod.compatibilityScore}% Closet Match`,
        stylingTip:
          prod.complementaryItems.length > 0
            ? `Pairs with your owned ${prod.complementaryItems.map((c) => c.name).join(' & ')}.`
            : `Complete this ${occasion.toLowerCase()} look with minimal accessories.`,
        items: [{ ...prod, source: 'catalog' }, ...prod.complementaryItems.slice(0, 2).map((c) => ({ ...c, source: 'wardrobe' }))]
      })),
      recommendedProducts: selected,
      engineMode: 'rule-based'
    };
  }

  const hasBlazer = wardrobe.find((w) => w.garmentType.toLowerCase().includes('blazer'));
  const hasFormalShirt = wardrobe.find((w) => w.garmentType.toLowerCase().includes('shirt'));
  const hasTrousers = wardrobe.find((w) => w.garmentType.toLowerCase().includes('trousers'));
  const hasLoafers = wardrobe.find((w) => w.garmentType.toLowerCase().includes('loafers'));

  if ((occasion === 'Interview' || occasion === 'Presentation' || requested.garment === 'blazer') && hasBlazer && hasFormalShirt && hasTrousers) {
    const coreItems = [hasBlazer, hasFormalShirt, hasTrousers, hasLoafers].filter(Boolean).map((i) => ({ ...i, source: 'wardrobe' }));
    const altSweater = wardrobe.find((w) => w.id === 'w-9');
    const outfits = [
      {
        id: 'outfit-1',
        title: 'Classic Executive Rewear',
        vibe: 'Polished • Zero New Spend',
        stylingTip: `Your ${hasBlazer.name} already delivers the sharp silhouette needed—no need to buy a new black blazer.${weather ? ` (${weather.layerTip})` : ''}`,
        items: coreItems
      }
    ];
    if (altSweater) {
      outfits.push({
        id: 'outfit-2',
        title: 'Smart Layered Presentation',
        vibe: 'Modern • Comfortable',
        stylingTip: 'Swap the formal shirt for your charcoal knit crewneck under the navy blazer.',
        items: [hasBlazer, altSweater, hasTrousers, hasLoafers].filter(Boolean).map((i) => ({ ...i, source: 'wardrobe' }))
      });
    }

    const compareCandidate = catalog.find((c) => c.garmentType.toLowerCase().includes('blazer')) || null;

    return {
      occasion,
      decision: 'REWEAR',
      confidence: 0.95,
      headline: 'You Already Own the Perfect Outfit!',
      explanation: `StyleLoop found your ${hasBlazer.name}, ${hasFormalShirt.name}, and ${hasTrousers.name}. Together they fulfil your ${occasion.toLowerCase()} requirement with zero new spending.`,
      missingItems: [],
      weather,
      outfits,
      recommendedProducts: [],
      compareCandidate: compareCandidate ? { ...compareCandidate, source: 'catalog' } : null,
      engineMode: 'rule-based'
    };
  }

  const dress = wardrobe.find((w) => w.category === 'Dresses');
  const denimJacket = wardrobe.find((w) => w.garmentType.toLowerCase().includes('denim jacket'));
  const sneakers = wardrobe.find((w) => w.garmentType.toLowerCase().includes('sneakers'));
  const jeans = wardrobe.find((w) => w.garmentType.toLowerCase().includes('jeans'));
  const sweater = wardrobe.find((w) => w.garmentType.toLowerCase().includes('sweater'));

  const restyleOutfits = [];
  if (dress && denimJacket && (occasion === 'Party' || occasion === 'Casual')) {
    restyleOutfits.push({
      id: 'outfit-1',
      title: 'Edgy Evening Restyle',
      vibe: 'Effortless Chic • Party Ready',
      stylingTip: `Layer your ${denimJacket.name} over the ${dress.name} and pair with ${sneakers ? sneakers.name : 'clean footwear'}.${weather ? ` (${weather.layerTip})` : ''}`,
      items: [dress, denimJacket, sneakers].filter(Boolean).map((i) => ({ ...i, source: 'wardrobe' }))
    });
  }
  if (hasFormalShirt && hasTrousers) {
    restyleOutfits.push({
      id: `outfit-${restyleOutfits.length + 1}`,
      title: 'Elevated Monochrome Restyle',
      vibe: 'Sharp • Minimalist',
      stylingTip: 'Tuck the crisp white shirt into tailored black trousers and pair with clean footwear.',
      items: [hasFormalShirt, hasTrousers, sneakers || hasLoafers].filter(Boolean).map((i) => ({ ...i, source: 'wardrobe' }))
    });
  }
  if (restyleOutfits.length < 2 && sweater && (jeans || hasTrousers)) {
    restyleOutfits.push({
      id: `outfit-${restyleOutfits.length + 1}`,
      title: 'Relaxed Layered Combo',
      vibe: 'Versatile • All-Day Comfort',
      stylingTip: 'Pair your knit crewneck with structured bottoms and clean sneakers.',
      items: [sweater, jeans || hasTrousers, sneakers].filter(Boolean).map((i) => ({ ...i, source: 'wardrobe' }))
    });
  }

  return {
    occasion,
    decision: 'RESTYLE',
    confidence: 0.9,
    headline: `Create Fresh ${occasion} Looks From Your Closet`,
    explanation: `You already own ${matchingWardrobe.length} versatile pieces that fit a ${occasion.toLowerCase()} vibe. Remixing them gives you a fresh look with zero new purchases.`,
    missingItems: [],
    weather,
    outfits: restyleOutfits.slice(0, 3),
    recommendedProducts: [],
    engineMode: 'rule-based'
  };
}
