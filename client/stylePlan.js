import { decide, eventText, key } from "./engine.js";
export function evaluatePurchase(x, items, budget) {
  const targets = {
    Tops: ["Bottoms"],
    Knitwear: ["Bottoms"],
    Outerwear: ["Tops", "Knitwear", "Dresses"],
    Bottoms: ["Tops", "Knitwear"],
    Dresses: ["Outerwear"],
  };
  const pairs = items.filter(
    (y) =>
      !y.laundry &&
      targets[x.category]?.includes(y.category) &&
      x.occasions
        .split(" ")
        .some((k) => y.occasions.toLowerCase().includes(k.toLowerCase())),
  );
  const similar = items.find(
    (y) =>
      x.src === y.src ||
      (x.category === y.category &&
        (x.type?.toLowerCase() === y.type?.toLowerCase() ||
          x.color.toLowerCase() === y.color.toLowerCase())),
  );
  const reasons = [
    pairs.length
      ? pairs.length + " pairing options in your closet."
      : "No matching layers or separates yet.",
    similar ? "You already have " + similar.name + "." : "",
    x.price > budget ? "Above your $" + budget + " limit." : "",
  ].filter(Boolean);
  return {
    pairs,
    similar,
    verdict: similar
      ? "Rewear first"
      : x.price > budget
        ? "Over budget"
        : pairs.length
          ? "Works with your closet"
          : "Check your styling options",
    reason: reasons.join(" "),
  };
}
export function week(s, rows, now = new Date(), weather = []) {
  const counts = new Map();
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now);
    date.setDate(now.getDate() + i);
    const event = rows.find(
      (r) => new Date(r.at).toDateString() === date.toDateString(),
    );
    const prompt = event ? eventText(event) : "Everyday casual";
    const climate = weather[i] || "";
    const plan = decide(prompt + " " + climate, s);
    const score = (a) => a.reduce((n, x) => n + (counts.get(x.id) || 0), 0);
    const options = plan.options.sort((a, b) => score(a) - score(b));
    options[0]?.forEach((x) => counts.set(x.id, 1 + (counts.get(x.id) || 0)));
    return { date, prompt, climate, event, options };
  });
}
export function followUp(thread) {
  const queries = thread.map((t) => t.prompt);
  const last = queries.at(-1);
  const changed =
    /wedding|interview|dinner|travel|party|flight|office|casual/i.test(last);
  return changed ? last : [last, ...queries.slice(0, -1).reverse()].join(" · ");
}

