import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const data = source("lib/home-project-checks.ts");
const visitor = JSON.parse(data.split("homeProjectChecks: readonly DecisionCheck[] = ")[1].split(";\n")[0]);
const seller = JSON.parse(data.split("boothProjectCheck: DecisionCheck = ")[1].split(";\n")[0]);
const all = [...visitor, seller];

test("all twelve editorial domains have one distinct destination and meaningful check", () => {
  assert.deepEqual(all.map(item => item.id), ["curtain", "flooring", "carpet", "wallpaper", "lighting", "renovation", "ceiling-partition-tv", "cabinets", "arrangement", "smart", "maintenance", "vendors"]);
  assert.equal(new Set(all.map(item => item.href)).size, 12);
  for (const item of all) {
    assert.match(item.href, /^\/(?:magazine\/[a-z\d-]+|tools\/[a-z\d-]+|for-business)$/);
    assert.ok(item.question.endsWith("؟"));
    assert.ok(item.action.length > 90);
    assert.equal(Boolean(item.nextHref), Boolean(item.nextLabel));
    if (item.nextHref) assert.match(item.nextHref, /^\/[a-z\d#/-]+$/);
  }
  assert.equal(seller.href, "/for-business");
  assert.equal(seller.nextHref, "/register-business");
  assert.ok(visitor.every(item => item.href !== seller.href && item.nextHref !== seller.nextHref));
});

test("magazine fragment links and destination anchors use the same domain ids", () => {
  const component = source("components/HomeProjectCheck.tsx");
  assert.ok(component.includes('"project-check-" + match.id'));
  assert.ok(component.includes('id={id}'));
  assert.ok(component.includes('item.href === route'));
  const hub = source("app/magazine/page.tsx");
  assert.ok(hub.includes('item.href + "#project-check-" + item.id'));
  assert.ok(hub.includes('boothProjectCheck.href + "#project-check-" + boothProjectCheck.id'));
  assert.ok(source("app/magazine/[slug]/page.tsx").includes('<HomeProjectCheck route={"/magazine/" + guide.slug}'));
  assert.ok(source("app/tools/wallpaper-calculator/page.tsx").includes('<HomeProjectCheck route="/tools/wallpaper-calculator"'));
  assert.ok(source("app/for-business/page.tsx").includes('<HomeProjectCheck route="/for-business"'));
});
