import test from "node:test";
import assert from "node:assert/strict";
import { buildBusinessProfileSeo as build } from "../lib/business-profile-seo.ts";

const profile = {
  slug: "hnyf-dyzayn-ghm",
  name: "حنیف دیزاین",
  city: "قم",
  area: "",
  category: "interior-design",
  services: ["طراحی داخلی", "کناف و سقف کاذب"],
  description: "حنیف دیزاین در قم؛ اجرای سقف کشسان، کناف و گچ‌برگ.",
};

test("a real Qom design booth targets its actual service rather than curtains", () => {
  const seo = build(profile);
  assert.match(seo.title, /کناف و سقف کاذب در قم/u);
  assert.doesNotMatch(seo.title, /پرده/u);
  assert.equal(seo.description, profile.description);
  assert.equal(seo.location, "قم");
  assert.equal(seo.canonical, "/business/hnyf-dyzayn-ghm");
});

test("curtain booth uses registered specialty and does not invent an offer", () => {
  const seo = build({ ...profile, slug: "booth", name: "نمونه", city: "تهران", area: "  تهران  ", category: "curtain", description: "", services: ["پرده زبرا", "پرده زبرا", "دوخت پرده"] });
  assert.match(seo.title, /پرده زبرا در تهران/u);
  assert.equal(seo.location, "تهران");
  assert.equal(seo.servicesText, "پرده زبرا، دوخت پرده");
  assert.doesNotMatch(seo.description, /قیمت|نصب/u);
});

test("description has local context and is clipped; missing records are not fabricated", () => {
  const seo = build({ ...profile, category: null, services: [], description: "متن معرفی تخصصی این غرفه و جزئیات اجرای طرح ".repeat(20) });
  assert.match(seo.description, /حنیف دیزاین، قم/u);
  assert.ok(seo.description.length <= 165);
  assert.equal(seo.servicesText, "");
  const empty = build({ ...profile, city: "", area: "", category: null, services: [], description: "" });
  assert.equal(empty.summary, "");
  assert.equal(empty.description, profile.name);
});
