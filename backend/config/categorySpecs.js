const CATEGORY_SPECS = {
  electrical: ['Voltage', 'Wattage', 'Material', 'Size'],
  tools: ['Tool Type', 'Size', 'Material', 'Power'],
  fasteners: ['Type', 'Size', 'Material', 'Grade'],
  plumbing: ['Material', 'Size', 'Length', 'Pressure'],
  'paint & accessories': ['Type', 'Finish', 'Color', 'Capacity']
};

function getSuggestedSpecs(categoryName) {
  if (!categoryName) return [];
  const norm = String(categoryName).toLowerCase().trim();
  const compact = norm.replace(/[^a-z0-9]+/g, '');
  const singularCompact = compact.endsWith('s') ? compact.slice(0, -1) : compact;

  // 1. Exact match (case-insensitive).
  for (const key of Object.keys(CATEGORY_SPECS)) {
    if (key.toLowerCase() === norm) return CATEGORY_SPECS[key];
  }

  // 2. Compact match — handles plurals / spacing / punctuation
  //    e.g. "Electricals" -> "electrical", "Paint & Accessories" variants.
  for (const key of Object.keys(CATEGORY_SPECS)) {
    const keyCompact = key.toLowerCase().replace(/[^a-z0-9]+/g, '');
    const keySingular = keyCompact.endsWith('s') ? keyCompact.slice(0, -1) : keyCompact;
    if (
      keyCompact === compact ||
      keySingular === compact ||
      keyCompact === singularCompact ||
      keySingular === singularCompact
    ) {
      return CATEGORY_SPECS[key];
    }
  }

  // 3. Substring / token match — "electrical goods" still maps to electrical,
  //    without ever mixing specs from unrelated categories.
  for (const key of Object.keys(CATEGORY_SPECS)) {
    const keyCompact = key.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (
      (keyCompact && compact.includes(keyCompact)) ||
      (compact && keyCompact.includes(compact))
    ) {
      return CATEGORY_SPECS[key];
    }
  }

  // Unknown category -> no suggestions (never show unrelated specs).
  return [];
}

module.exports = { getSuggestedSpecs, CATEGORY_SPECS };
