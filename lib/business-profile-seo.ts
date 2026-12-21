const labels = new Map([
  ["curtain", "پرده و پوشش پنجره"],
  ["flooring", "پارکت و کفپوش"],
  ["carpet", "موکت"],
  ["wallpaper", "کاغذ دیواری و دیوارپوش"],
  ["interior-design", "طراحی و دکوراسیون داخلی"],
  ["smart-home", "خانه هوشمند"],
  ["lighting", "نورپردازی داخلی"],
]);

type Profile = {
  slug: string;
  name: string;
  city: string;
  area: string;
  category: string | null;
  services: readonly string[];
  description: string;
};

const clean = (value: string) => value.replace(/\s+/gu, " ").trim();
const key = (value: string) => clean(value).normalize("NFC").replace(/[يى]/gu, "ی").replace(/ك/gu, "ک").replace(/[\s\u200c]/gu, "");
function shorten(value: string, limit: number) {
  if (value.length <= limit) return value;
  const prefix = value.slice(0, limit - 1);
  const boundary = prefix.lastIndexOf(" ");
  return (boundary >= Math.floor(limit / 2) ? prefix.slice(0, boundary) : prefix).trimEnd() + "…";
}

export function buildBusinessProfileSeo(profile: Profile) {
  const name = clean(profile.name);
  const city = clean(profile.city);
  const rawArea = clean(profile.area);
  const area = key(rawArea) !== key(city) ? rawArea : "";
  const category = labels.get(profile.category ?? "") || "";
  const services = [...new Map(profile.services.map(clean).filter(Boolean).map(service => [key(service), service])).values()];
  const servicesText = services.slice(0, 3).join("، ");
  const generic = new Set([key(category), "طراحیداخلی", "دکوراسیونداخلی"]);
  const specific = services.find(service => {
    const phrase = key(service);
    return service.length <= 31 && !generic.has(phrase) && !key(category).includes(phrase) && !key(name).includes(phrase);
  });
  const primary = specific || category;
  const topic = primary && city ? primary + " در " + city : primary || city;
  const title = [name, topic, "خونه‌نما"].filter(Boolean).join(" | ");
  const location = [city, area].filter(Boolean).join("، ");
  const summary = [category, location].filter(Boolean).join("، ");
  const intro = clean(profile.description);
  const context = [!key(intro).includes(key(name)) ? name : "", city && !key(intro).includes(key(city)) ? city : ""].filter(Boolean).join("، ");
  const fallback = [name, summary, servicesText].filter(Boolean).join(" | ");
  const description = shorten(intro ? [context, intro].filter(Boolean).join("؛ ") : fallback, 165);
  const canonical = "/business/" + profile.slug;
  return { title, description, canonical, location, summary, servicesText };
}
