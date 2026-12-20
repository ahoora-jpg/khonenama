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

const supplementSource = source("lib/home-project-answers.ts");
const supplements = JSON.parse(supplementSource.split("readonly PracticalAnswer[]> = ")[1].trim().slice(0, -1));
test("supplementary answers are substantive, sourced and not duplicate headings", () => {
  assert.deepEqual(Object.keys(supplements), all.map(item => item.id));
  const headings = new Set(all.map(item => item.question));
  let answerCount = 0;
  for (const [group, answers] of Object.entries(supplements)) {
    assert.ok(answers.length >= 2, group);
    assert.equal(new Set(answers.map(answer => answer.id)).size, answers.length);
    for (const answer of answers) {
      assert.match(answer.id, /^[a-z0-9-]+$/);
      assert.match(answer.question, /؟$/);
      assert.ok(answer.answer.length > 90);
      assert.equal(new URL(answer.source).protocol, "https:");
      assert.ok(!headings.has(answer.question), answer.question);
      headings.add(answer.question);
      answerCount++;
    }
  }
  assert.equal(answerCount, 24);
  const component = source("components/HomeProjectCheck.tsx");
  assert.ok(component.includes("homeProjectAnswers[match.id]"));
  assert.ok(component.includes('id={id + "-" + answer.id}'));
  assert.ok(component.includes("{answer.answer}"));
});
