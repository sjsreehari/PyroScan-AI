export type Place = { id: string; name: string; area: string; lat: number; lon: number };

/** The regions PyroScan watches. Each rating is for this one point, not the whole region. */
export const REGIONS: Place[] = [
  { id: "mato-grosso", name: "Mato Grosso", area: "Brazil", lat: -12.6819, lon: -55.6896 },
  { id: "canberra", name: "Canberra region", area: "Australia", lat: -35.2809, lon: 149.13 },
  { id: "western-cape", name: "Western Cape", area: "South Africa", lat: -33.9249, lon: 18.4241 },
  { id: "angeles", name: "Angeles National Forest", area: "United States", lat: 34.5, lon: -118.2 },
  { id: "athens", name: "Athens outskirts", area: "Greece", lat: 37.9838, lon: 23.7275 },
  { id: "british-columbia", name: "British Columbia", area: "Canada", lat: 53.7267, lon: -127.6476 },
  { id: "alberta", name: "Alberta forests", area: "Canada", lat: 54, lon: -115 },
  { id: "siberia", name: "Siberian forests", area: "Russia", lat: 60, lon: 105 },
];
