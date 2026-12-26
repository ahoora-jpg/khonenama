import { MIN_SERVICE_BUSINESSES, servicePath, type ServiceEntry } from "./service-catalog";

const baseUrl = "https://khonenama.ir";
type DirectoryBusiness = { slug: string; name: string };

/** Describe only the actual rendered directory and visible breadcrumb.
 * Never describe Khone-Nama as the provider or manufacture offers, prices or reviews.
 */
export function buildServiceDirectorySeo(item: ServiceEntry, categoryName: string, businesses: readonly DirectoryBusiness[]) {
 const path = servicePath(item);
 const pageUrl = baseUrl + path;
 const canonicalCategory = path.split("/")[2];
 const breadcrumb = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
   {"@type": "ListItem", position: 1, name: "خانه", item: baseUrl + "/"},
   {"@type": "ListItem", position: 2, name: categoryName, item: baseUrl + "/category/" + canonicalCategory},
   {"@type": "ListItem", position: 3, name: item.name, item: pageUrl},
  ],
 };
 const indexable = businesses.length >= MIN_SERVICE_BUSINESSES;
 const directory = indexable ? {
  "@context": "https://schema.org", "@type": "CollectionPage", "@id": pageUrl + "#webpage",
  name: item.name + "؛ انتخاب کسب‌وکار و استعلام", url: pageUrl, inLanguage: "fa-IR",
  description: item.description,
  mainEntity: {
   "@type": "ItemList", numberOfItems: businesses.length,
   itemListElement: businesses.map((business, index) => ({
     "@type": "ListItem", position: index + 1, name: business.name,
     url: baseUrl + "/business/" + encodeURIComponent(business.slug),
   })),
  },
 } : null;
 return {path, pageUrl, indexable, breadcrumb, directory};
}
