export const nationwideEditorialDate = "2026-12-20";

const revisedGuides = new Set([
  "thermowall-guide",
  "interior-lighting-guide",
  "interior-design-process",
  "thermal-vs-blackout-curtains",
  "bamboo-woven-curtain-guide",
  "smart-home-without-internet-guide",
]);

export function nationwideGuideModifiedAt(slug: string): string | undefined {
  return revisedGuides.has(slug) ? nationwideEditorialDate : undefined;
}
