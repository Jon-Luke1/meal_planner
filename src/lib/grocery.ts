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
