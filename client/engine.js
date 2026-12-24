import products from "./products.json" with { type: "json" };
export const categories = [
  "Tops",
  "Outerwear",
  "Knitwear",
  "Bottoms",
  "Dresses",
  "Traditional",
  "Footwear",
  "Accessories",
];
export const seed = [
  ["3", "Sand Utility Jacket", 1, "Sand", "Casual Travel"],
  ["4", "Slate V-Neck Knit", 2, "Blue", "Work Casual Travel"],
  ["18", "Draped White Tee", 0, "White", "Work Casual Party Travel"],
  ["16", "Black Moto Jacket", 1, "Black", "Party Casual"],
  ["19", "Cherry V-Neck Tee", 0, "Red", "Party Casual"],
  ["17", "Navy Raincoat", 1, "Navy", "Travel Casual"],
  ["2", "Raglan Henley", 0, "White", "Travel Casual"],
  ["look0", "Navy Tailored Blazer", 1, "Navy", "Work Party"],
  ["look1", "Pleated Trousers", 3, "Black", "Work Party Casual Travel"],
  ["look2", "Straight Jeans", 3, "Blue", "Casual Travel Party"],
  ["look3", "Emerald Anarkali", 5, "Green", "Wedding", 85],
  ["look4", "Burgundy Lehenga", 5, "Burgundy", "Wedding", 140],
].map(([id, name, c, color, occasions, price]) => ({
  id,
  name,
  category: categories[c],
  color,
  occasions,
  price,
  style: occasions.includes("Work") ? "Classic" : occasions.split(" ")[0],
  type: name.split(" ").at(-1),
  pattern: id === "look2" ? "Denim" : "Solid",
  src: "/img/" + id + ".png",
}));
const examples = seed.map((x) => ({
  ...x,
  id: "buy" + x.id,
  price:
    x.price ||
    { Tops: 25, Bottoms: 48, Outerwear: 75, Knitwear: 45 }[x.category],
}));
export const catalog = [...products, ...examples];
export const example = {
  Name: "",
  For: "All",
  Styles: "Classic, Minimal",
  Colors: "Black, White, Navy",
  Occasions: "Work, Dinner",
  Min: 0,
  Max: 150,
  Sizes: "",
  Comfort: "",
};
export const dress = {
  Work: "Smart tailoring",
  Party: "Chic casual",
  Travel: "Comfortable layers",
  Wedding: "Traditional / festive",
  Casual: "Everyday casual",
};
export function occasion(text) {
  return /wedding|festiv|shaadi|sangeet|bridal|ceremony|reception|lehenga|anarkali|traditional/i.test(
    text,
  )
    ? "Wedding"
    : /interview|office|work|client|meeting|presentation|conference|formal|business|blazer/i.test(
          text,
        )
      ? "Work"
      : /dinner|party|birthday|date night|rooftop|club|cocktail|evening/i.test(
            text,
          )
        ? "Party"
        : /trip|flight|travel|airport|vacation|roadtrip/i.test(text)
          ? "Travel"
          : "Casual";
}
export const key = (items) =>
  items
    .map((x) => x.id)
    .sort()
    .join(":");
export function itemGender(x) {
  if (x?.gender) return x.gender;
  const text = [x?.name, x?.type, x?.url].filter(Boolean).join(" ");
  if (
    /\b(women|women's|womens|woman|female|ladies|dress|dresses|skirt|blouse|camisole|cami|romper|legging|anarkali|lehenga)\b/i.test(
      text,
    ) ||
    /\/(womens-|f-)/i.test(x?.url || "") ||
    ["18", "19", "look3", "look4"].includes(x?.id)
  )
    return "women";
  if (
    /\b(men|men's|mens|man|male)\b/i.test(text) ||
    /\/(mens-|m-)/i.test(x?.url || "") ||
    x?.brand === "Taylor Stitch"
  )
    return "men";
  return "unisex";
}
export function matchesGender(x, profileFor) {
  const target =
    profileFor === "Men's" || profileFor === "men"
      ? "men"
      : profileFor === "Women's" || profileFor === "women"
        ? "women"
        : "";
  if (!target) return true;
  const g = itemGender(x);
  return g === target || g === "unisex";
}
export function decide(text, state, ai = {}) {
  const { items, profile: p, looks } = state;
  const kind = Object.hasOwn(dress, ai.occasion) ? ai.occasion : occasion(text);
  const max = Math.min(
    +p.Max,
    Number(
      text.match(/(?:under|budget|up to|below)\s*\$?(\d+)/i)?.[1] ?? p.Max,
    ),
  );
  const scores = (x) =>
    (/\b(cold|rain)\b/i.test(text) && x.category === "Outerwear" ? 8 : 0) -
    (/\bhot\b/i.test(text) && ["Outerwear", "Knitwear"].includes(x.category)
      ? 12
      : 0) +
    [x.type, x.color, x.category, x.name].filter(
      (v) => v && text.toLowerCase().includes(v.toLowerCase()),
    ).length *
      6 +
    (p.Colors.toLowerCase().includes(x.color.toLowerCase()) ? 1 : 0) +
    (p.Styles.toLowerCase().includes(x.style.toLowerCase()) ? 1 : 0) +
    (x.favorite ? 2 : 0) -
    (x.wears || 0) * 0.6 +
    (ai.ids?.includes?.(x.id) ? 3 : 0);
  const match = (x) =>
    x.occasions
      .split(/[, /]+/)
      .some(
        (t) =>
          t &&
          (t.toLowerCase() === kind.toLowerCase() ||
            (kind !== "Casual" && occasion(t) === kind)),
      ) ||
    (kind === "Wedding" && x.category === "Traditional");
  const excluded = /without |skip |no |avoid /i.test(text)
    ? text
        .toLowerCase()
        .split(/without |skip |no |avoid /)
        .slice(1)
        .map((v) => v.split(/[.,·]/)[0])
    : [];
  const relevant = items
    .filter(
      (x) =>
        !x.laundry &&
        matchesGender(x, p.For) &&
        match(x) &&
        !excluded.some(
          (v) =>
            [x.type, x.color, x.category].some(
              (k) => k && v.includes(k.toLowerCase()),
            ) ||
            (x.category === "Outerwear" && /jacket|layer/.test(v)),
        ),
    )
    .sort((a, b) => scores(b) - scores(a));
  const by = (...cats) =>
    relevant.filter((x) => cats.includes(x.category)).slice(0, 12);
  const outfits = by("Dresses", "Traditional").map((x) => [x]);
  const tops = by("Tops", "Knitwear"),
    bottoms = by("Bottoms"),
    layers = by("Outerwear");
  for (const top of tops)
    for (const bottom of bottoms) {
      for (const outer of [...layers, null])
        outfits.push([outer, top, bottom].filter(Boolean));
    }
  const extra = by("Footwear")[0];
  if (extra) outfits.forEach((a) => a.push(extra));
  const rank = (a) =>
    a.reduce((n, x) => n + scores(x), 0) +
    (looks.find((l) => l.id === key(a))?.vote || 0) * 20;
  outfits.sort((a, b) => rank(b) - rank(a));
  const purchase = !outfits.length;
  const action = purchase
    ? "Purchase"
    : kind === "Party" || /restyle|remix|fresh|new look/i.test(text)
      ? "Restyle"
      : "Rewear";
  const needs =
    kind === "Wedding"
      ? ["Traditional", "Dresses"]
      : !tops.length && !bottoms.length
        ? ["Tops", "Bottoms", "Dresses"]
        : tops.length
          ? ["Bottoms", "Dresses"]
          : ["Tops", "Knitwear", "Dresses"];
  const shop = (kind === "Wedding" ? examples : state.inventory || products)
    .filter(
      (x) =>
        x.available !== false &&
        matchesGender(x, p.For) &&
        !items.some((y) => y.src === x.src) &&
        match(x) &&
        needs.includes(x.category) &&
        x.price >= +p.Min &&
        x.price <= max,
    )
    .sort((a, b) => scores(b) - scores(a));
  const options = purchase
    ? shop
        .slice(0, 3)
        .map((x) => [
          x,
          ...(needs.includes("Dresses") &&
          ["Traditional", "Dresses"].includes(x.category)
            ? []
            : [tops[0] || bottoms[0], layers[0]].filter(Boolean)),
        ])
    : outfits.slice(0, 3);
  // Chat chooses among complete, eligible outfits. Keep its preview first.
  if (
    Number.isInteger(ai.choice) &&
    ai.choice > 0 &&
    ai.choice < options.length
  )
    options.unshift(...options.splice(ai.choice, 1));
  const reason =
    purchase && max < +p.Min
      ? "Your request is below your profile minimum. Lower it to see available pieces."
      : purchase
        ? "Your wardrobe has no complete " +
          dress[kind].toLowerCase() +
          " look. Check " +
          needs.join(" or ").toLowerCase() +
          " within $" +
          p.Min +
          "–$" +
          max +
          "."
        : action === "Restyle"
          ? "Mix familiar pieces in a different way. Try pairing " +
            options[0][0].name +
            " with " +
            (options[0][1]?.name || "a contrasting accessory") +
            "."
          : "Your " +
            options[0].map((x) => x.name).join(" + ") +
            " already cover this dress code. You can skip the purchase.";
  return {
    kind,
    action,
    options,
    reason,
    text,
    tip: typeof ai.tip === "string" ? ai.tip : null,
  };
}
export function events() {
  return [
    ["Client presentation", 1, 10],
    ["Rooftop dinner", 3, 19],
    ["Wedding ceremony", 10, 17],
  ].map(([title, d, h]) => {
    let date = new Date();
    date.setDate(date.getDate() + d);
    date.setHours(h, 30, 0, 0);
    return { title, id: "sample" + d, at: +date, source: "Sample" };
  });
}
export function eventText(e) {
  return [
    e.title,
    e.location,
    occasion(e.title + " " + (e.location || "")) === "Casual" &&
    new Date(e.at).getHours() >= 18
      ? "evening"
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}
export function guess(name) {
  const category = /blazer|coat|jacket/i.test(name)
    ? "Outerwear"
    : /jean|pant|trouser|skirt/i.test(name)
      ? "Bottoms"
      : /knit|sweater/i.test(name)
        ? "Knitwear"
        : /dress/i.test(name)
          ? "Dresses"
          : /kurta|saree|lehenga|anarkali/i.test(name)
            ? "Traditional"
            : /shoe|sneaker|boot/i.test(name)
              ? "Footwear"
              : "Tops";
  return {
    name,
    category,
    type: name.split(" ").at(-1),
    color:
      name.match(
        /black|blue|green|white|pink|red|grey|navy|beige|brown/i,
      )?.[0] || "Neutral",
    pattern: /strip/i.test(name) ? "Striped" : "Solid",
    style: "Classic",
    occasions:
      category === "Traditional"
        ? "Wedding"
        : /trouser|blazer|shirt/i.test(name)
          ? "Work Casual"
          : category === "Dresses"
            ? "Party"
            : "Casual Travel",
  };
}
