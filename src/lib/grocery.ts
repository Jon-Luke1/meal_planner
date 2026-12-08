// Store-walk order. Items are grouped under these headings on the list.
export const CATEGORIES = [
  "Produce",
  "Meat & Seafood",
  "Dairy & Eggs",
  "Bakery",
  "Pantry",
  "Frozen",
  "Beverages",
  "Household",
  "Other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_EMOJI: Record<Category, string> = {
  Produce: "🥬",
  "Meat & Seafood": "🥩",
  "Dairy & Eggs": "🥛",
  Bakery: "🍞",
  Pantry: "🥫",
  Frozen: "🧊",
  Beverages: "🥤",
  Household: "🧻",
  Other: "🛒",
};

type Rule = [RegExp, Category, string];

// First match wins, so specific phrases come before general words
// ("peanut butter" before "butter", "ice cream" before "cream", ...).
const RULES: Rule[] = [
  [/\b(peanut|almond|nut|cashew) butter\b/, "Pantry", "🥜"],
  [/\bcoconut (milk|cream)\b/, "Pantry", "🥥"],
  [/\b(broth|stock|bouillon)\b/, "Pantry", "🥣"],
  [/\b(black|kidney|pinto|garbanzo|navy|white) beans?\b|\bchickpeas?\b|\blentils?\b/, "Pantry", "🫘"],
  [/\bcanned\b|\btomato (sauce|paste)\b|\b(crushed|diced) tomatoes\b/, "Pantry", "🥫"],
  [/\b(black pepper|ground pepper|peppercorns?|red pepper flakes?|cayenne)\b/, "Pantry", "🧂"],
  [/\bice cream\b|\bgelato\b|\bsorbet\b/, "Frozen", "🍨"],
  [/\bfrozen\b|\bpopsicles?\b/, "Frozen", "🧊"],

  [/\beggs?\b/, "Dairy & Eggs", "🥚"],
  [/\b(cheese|parmesan|mozzarella|cheddar|feta|ricotta|brie|gouda)\b/, "Dairy & Eggs", "🧀"],
  [/\b(butter|ghee|margarine)\b/, "Dairy & Eggs", "🧈"],
  [/\b(milk|half and half|half-and-half|cream|yogurt|yoghurt|kefir|sour cream)\b/, "Dairy & Eggs", "🥛"],

  [/\b(shrimp|prawns?)\b/, "Meat & Seafood", "🍤"],
  [/\b(salmon|tuna|fish|cod|tilapia|halibut|crab|scallops?|lobster)\b/, "Meat & Seafood", "🐟"],
  [/\b(chicken|turkey|duck|wings?|drumsticks?)\b/, "Meat & Seafood", "🍗"],
  [/\b(beef|steak|pork|bacon|sausages?|ham|lamb|brisket|ribs?|hot dogs?|meatballs?|ground (beef|turkey|pork))\b/, "Meat & Seafood", "🥩"],

  [/\b(bread|bagels?|buns?|rolls?|tortillas?|pita|naan|croissants?|muffins?|baguette|wraps?|english muffins?)\b/, "Bakery", "🍞"],

  [/\b(juice|lemonade)\b/, "Beverages", "🧃"],
  [/\bapples?\b/, "Produce", "🍎"],
  [/\bbananas?\b/, "Produce", "🍌"],
  [/\b(oranges?|clementines?|mandarins?|tangerines?)\b/, "Produce", "🍊"],
  [/\b(lemons?|limes?)\b/, "Produce", "🍋"],
  [/\bgrapes?\b/, "Produce", "🍇"],
  [/\b(strawberr(y|ies)|blueberr(y|ies)|raspberr(y|ies)|blackberr(y|ies)|berries)\b/, "Produce", "🍓"],
  [/\bavocados?\b/, "Produce", "🥑"],
  [/\b(sweet potatoes?|potatoes?|yams?)\b/, "Produce", "🥔"],
  [/\btomato(es)?\b/, "Produce", "🍅"],
  [/\bcarrots?\b/, "Produce", "🥕"],
  [/\b(onions?|shallots?|scallions?|green onions?|leeks?)\b/, "Produce", "🧅"],
  [/\bgarlic\b/, "Produce", "🧄"],
  [/\b(broccoli|cauliflower|brussels sprouts?)\b/, "Produce", "🥦"],
  [/\b(lettuce|spinach|kale|arugula|salad|greens|cabbage|celery|chard|romaine)\b/, "Produce", "🥬"],
  [/\b(bell peppers?|peppers?|jalape[nñ]os?|chil(i|e)s?)\b/, "Produce", "🫑"],
  [/\b(cucumbers?|zucchini|squash)\b/, "Produce", "🥒"],
  [/\bmushrooms?\b/, "Produce", "🍄"],
  [/\bcorn\b/, "Produce", "🌽"],
  [/\bginger\b/, "Produce", "🫚"],
  [/\b(cilantro|parsley|basil|mint|dill|thyme|rosemary|sage|chives|herbs?)\b/, "Produce", "🌿"],
  [/\b(green beans?|peas|snap peas|edamame|asparagus)\b/, "Produce", "🫛"],
  [/\b(pears?|peach(es)?|nectarines?|plums?|apricots?)\b/, "Produce", "🍐"],
  [/\b(melons?|watermelon|cantaloupe)\b/, "Produce", "🍉"],
  [/\bpineapple\b/, "Produce", "🍍"],
  [/\bmangos?\b/, "Produce", "🥭"],
  [/\bcherr(y|ies)\b/, "Produce", "🍒"],
  [/\beggplant\b/, "Produce", "🍆"],
  [/\b(pumpkin|beets?|radish(es)?|turnips?|fruit|vegetables?|veggies)\b/, "Produce", "🥗"],

  [/\b(coffee|espresso)\b/, "Beverages", "☕"],
  [/\btea\b/, "Beverages", "🍵"],
  [/\b(soda|cola|sparkling|seltzer|lemonade|water|beer|wine|kombucha|drinks?)\b/, "Beverages", "🥤"],

  [/\b(paper towels?|toilet paper|napkins?|tissues?)\b/, "Household", "🧻"],
  [/\b(dish soap|detergent|soap|sponges?|shampoo|conditioner|toothpaste|toothbrush|cleaner|bleach)\b/, "Household", "🧼"],
  [/\b(trash bags?|garbage bags?|foil|plastic wrap|parchment|ziploc|zip bags?|batteries|light bulbs?)\b/, "Household", "🗑️"],

  [/\b(pasta|spaghetti|penne|noodles?|macaroni|lasagna|fettuccine|orzo)\b/, "Pantry", "🍝"],
  [/\b(rice|quinoa|couscous|barley)\b/, "Pantry", "🍚"],
  [/\b(oats|oatmeal|cereal|granola)\b/, "Pantry", "🥣"],
  [/\b(flour|sugar|baking soda|baking powder|yeast|cornstarch|vanilla|cocoa|chocolate chips?|brown sugar)\b/, "Pantry", "🧁"],
  [/\b(honey|maple syrup|syrup|jam|jelly)\b/, "Pantry", "🍯"],
  [/\b(oil|olive oil|vinegar)\b/, "Pantry", "🫒"],
  [/\b(salt|spices?|cumin|paprika|oregano|cinnamon|seasoning|garlic powder|chili powder|turmeric|nutmeg)\b/, "Pantry", "🧂"],
  [/\b(sauce|ketchup|mustard|mayo|mayonnaise|salsa|dressing|soy sauce|hot sauce|bbq|marinara|pesto)\b/, "Pantry", "🫙"],
  [/\b(nuts?|almonds?|walnuts?|pecans?|cashews?|peanuts?|pistachios?|seeds?|raisins?)\b/, "Pantry", "🥜"],
  [/\b(chips|crackers?|popcorn|pretzels?|snacks?)\b/, "Pantry", "🥨"],
  [/\b(cookies?|chocolate|candy)\b/, "Pantry", "🍪"],
  [/\b(tofu|tempeh)\b/, "Pantry", "🥡"],
];

export function categorize(name: string): { category: Category; emoji: string } {
  const n = name.toLowerCase();
  for (const [re, category, emoji] of RULES) {
    if (re.test(n)) return { category, emoji };
  }
  return { category: "Other", emoji: CATEGORY_EMOJI.Other };
}

export const normalizeName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

export const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// Shown as quick-add chips until the household builds its own history.
export const COMMON_ITEMS = [
  "milk", "eggs", "butter", "bread", "bananas", "apples", "onions", "garlic",
  "potatoes", "tomatoes", "lettuce", "carrots", "chicken breast", "ground beef",
  "cheese", "yogurt", "rice", "pasta", "olive oil", "coffee", "orange juice",
  "cereal", "peanut butter", "paper towels", "toilet paper", "dish soap", "trash bags",
];

// A broader list of typical groceries, used by the add-item search after the
// household's own past items.
export const TYPICAL_ITEMS = [
  ...COMMON_ITEMS,
  // produce
  "avocados", "bell peppers", "broccoli", "cauliflower", "celery", "cilantro", "cucumbers", "grapes",
  "green beans", "green onions", "jalapenos", "kale", "lemons", "limes", "mushrooms", "oranges",
  "parsley", "basil", "pears", "peaches", "pineapple", "red onions", "romaine lettuce", "spinach",
  "strawberries", "blueberries", "raspberries", "sweet potatoes", "watermelon", "zucchini", "corn",
  "asparagus", "cabbage", "ginger", "mangos", "baby carrots", "cherry tomatoes", "salad mix",
  // meat & seafood
  "chicken thighs", "chicken wings", "whole chicken", "ground turkey", "bacon", "sausage", "steak",
  "pork chops", "ham", "hot dogs", "salmon", "shrimp", "tuna", "tilapia", "deli turkey", "deli ham",
  // dairy & eggs
  "cream cheese", "sour cream", "heavy cream", "half and half", "shredded cheese", "mozzarella",
  "cheddar cheese", "parmesan", "cottage cheese", "almond milk", "oat milk", "greek yogurt", "whipped cream",
  // bakery
  "bagels", "tortillas", "hamburger buns", "hot dog buns", "english muffins", "pita bread", "rolls", "sandwich bread",
  // pantry
  "flour", "sugar", "brown sugar", "baking soda", "baking powder", "vanilla extract", "honey", "maple syrup",
  "oats", "quinoa", "black beans", "chickpeas", "canned tomatoes", "tomato sauce", "tomato paste",
  "chicken broth", "beef broth", "soy sauce", "vinegar", "ketchup", "mustard", "mayonnaise", "salsa",
  "hot sauce", "bbq sauce", "salad dressing", "jam", "nutella", "almonds", "walnuts", "crackers",
  "chips", "popcorn", "pretzels", "granola bars", "cookies", "chocolate chips", "spaghetti", "penne",
  "macaroni", "noodles", "pasta sauce", "salt", "black pepper", "cinnamon", "garlic powder", "cumin",
  "paprika", "oregano", "vegetable oil", "canola oil", "cooking spray", "coconut milk", "raisins",
  // frozen
  "frozen vegetables", "frozen fruit", "frozen pizza", "ice cream", "frozen waffles", "frozen berries",
  "frozen chicken nuggets", "frozen peas",
  // beverages
  "tea", "sparkling water", "bottled water", "apple juice", "lemonade", "soda", "beer", "wine", "coffee creamer",
  // household
  "paper plates", "napkins", "aluminum foil", "plastic wrap", "ziploc bags", "sponges", "laundry detergent",
  "hand soap", "shampoo", "conditioner", "toothpaste", "tissues", "batteries", "light bulbs",
];

export type SearchHit = { name: string; source: "history" | "typical" };

/**
 * Live-search for the add-item box. `past` (the household's own items, best first)
 * is listed before `typical`. Every word typed must appear in the name; names that
 * start with the query rank above names that merely contain it.
 */
export function searchItems(
  query: string,
  past: string[],
  typical: string[],
  exclude: Set<string>,
  limit = 6,
): SearchHit[] {
  const tokens = normalizeName(query).split(" ").filter(Boolean);
  if (!tokens.length) return [];

  const pool: SearchHit[] = [
    ...past.map((name) => ({ name, source: "history" as const })),
    ...typical.map((name) => ({ name, source: "typical" as const })),
  ];

  const seen = new Set<string>();
  const scored: { hit: SearchHit; score: number; order: number }[] = [];
  pool.forEach((hit, order) => {
    const key = normalizeName(hit.name);
    if (seen.has(key) || exclude.has(key)) return;
    seen.add(key);
    if (!tokens.every((t) => key.includes(t))) return;
    const first = key.indexOf(tokens[0]);
    const score =
      key === tokens.join(" ") ? 0 : first === 0 ? 1 : key.split(" ").some((w) => w.startsWith(tokens[0])) ? 2 : 3;
    scored.push({ hit, score, order });
  });
  return scored.sort((a, b) => a.score - b.score || a.order - b.order).slice(0, limit).map((s) => s.hit);
}
