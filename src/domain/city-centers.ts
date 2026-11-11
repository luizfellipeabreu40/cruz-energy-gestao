/** Sedes municipais de Goiás em WGS84, coordenadas públicas. Interlândia é distrito de Anápolis. */
const SEATS: Record<string, { lat: number; lng: number }> = {
  abadiania: { lat: -16.204, lng: -48.7067 },
  alexania: { lat: -16.0834, lng: -48.5076 },
  anapolis: { lat: -16.3286, lng: -48.9533 },
  "aparecida de goiania": { lat: -16.8233, lng: -49.2439 },
  aracu: { lat: -16.3563, lng: -49.6806 },
  "bela vista de goias": { lat: -16.9693, lng: -48.9516 },
  brazabrantes: { lat: -16.4281, lng: -49.3861 },
  "campo limpo de goias": { lat: -16.2972, lng: -49.0894 },
  caturai: { lat: -16.4447, lng: -49.4936 },
  ceres: { lat: -15.3067, lng: -49.5978 },
  "cocalzinho de goias": { lat: -15.7914, lng: -48.7756 },
  "corumba de goias": { lat: -15.9247, lng: -48.8092 },
  damolandia: { lat: -16.2542, lng: -49.3631 },
  goianapolis: { lat: -16.5097, lng: -49.0236 },
  goiania: { lat: -16.6869, lng: -49.2648 },
  goianesia: { lat: -15.3175, lng: -49.1175 },
  goianira: { lat: -16.4961, lng: -49.4264 },
  heitorai: { lat: -15.7192, lng: -49.8267 },
  hidrolandia: { lat: -16.9626, lng: -49.2264 },
  inhumas: { lat: -16.3578, lng: -49.4961 },
  interlandia: { lat: -16.2247, lng: -49.0106 },
  itaberai: { lat: -16.0206, lng: -49.8103 },
  itaguari: { lat: -15.9181, lng: -49.3814 },
  itaguaru: { lat: -15.7569, lng: -49.6353 },
  itapuranga: { lat: -15.5608, lng: -49.9486 },
  jaragua: { lat: -15.7564, lng: -49.3344 },
  jesupolis: { lat: -15.9483, lng: -49.3739 },
  "leopoldo de bulhoes": { lat: -16.6194, lng: -48.7431 },
  neropolis: { lat: -16.4047, lng: -49.2186 },
  "nova veneza": { lat: -16.3714, lng: -49.3219 },
  "ouro verde de goias": { lat: -16.2186, lng: -49.1947 },
  "petrolina de goias": { lat: -16.0969, lng: -49.3378 },
  pirenopolis: { lat: -15.8507, lng: -48.9589 },
  "santa rosa de goias": { lat: -16.0842, lng: -49.4947 },
  "sao francisco de goias": { lat: -15.9258, lng: -49.2608 },
  "senador canedo": { lat: -16.7083, lng: -49.0931 },
  silvania: { lat: -16.6589, lng: -48.6083 },
  "taquaral de goias": { lat: -16.0522, lng: -49.6036 },
  trindade: { lat: -16.6492, lng: -49.4889 },
};

export function normalizeCity(city: string): string {
  return city.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

export function cityCenter(city: string | null | undefined): { lat: number; lng: number } | null {
  if (!city) return null;
  return SEATS[normalizeCity(city)] ?? null;
}

export type PlantLocation = {
  id: string;
  name: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  href: string;
  /** Coordenada já gravada como centro da cidade, sem deslocar de novo. */
  approximateStored?: boolean;
};

export type PlantMarker = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  href: string;
  approximate: boolean;
};

function finitePair(lat: number | null, lng: number | null): boolean {
  return lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng);
}

function shift(center: { lat: number; lng: number }, index: number, total: number): { lat: number; lng: number } {
  if (total <= 1) return center;
  const radius = 0.01;
  const angle = (2 * Math.PI * index) / total;
  const lat = center.lat + radius * Math.cos(angle);
  const lng = center.lng + (radius * Math.sin(angle)) / Math.cos((center.lat * Math.PI) / 180);
  return { lat, lng };
}

/** Usa a coordenada da usina. Sem ela, usa o centro da cidade e afasta as da mesma sede. */
export function plantMarkers(plants: PlantLocation[]): PlantMarker[] {
  const missing = plants.filter((plant) => !finitePair(plant.latitude, plant.longitude));
  const groups = new Map<string, PlantLocation[]>();
  for (const plant of missing) {
    const key = normalizeCity(plant.city || "");
    const list = groups.get(key) ?? [];
    list.push(plant);
    groups.set(key, list);
  }
  for (const list of groups.values()) list.sort((a, b) => a.id.localeCompare(b.id));

  const markers: PlantMarker[] = [];
  for (const plant of plants) {
    if (finitePair(plant.latitude, plant.longitude) && plant.approximateStored) {
      markers.push({ id: plant.id, name: plant.name, lat: plant.latitude as number, lng: plant.longitude as number, href: plant.href, approximate: true });
      continue;
    }
    if (finitePair(plant.latitude, plant.longitude)) {
      markers.push({ id: plant.id, name: plant.name, lat: plant.latitude as number, lng: plant.longitude as number, href: plant.href, approximate: false });
      continue;
    }
    const center = cityCenter(plant.city);
    if (!center) continue;
    const group = groups.get(normalizeCity(plant.city || "")) ?? [plant];
    const index = Math.max(0, group.findIndex((item) => item.id === plant.id));
    const moved = shift(center, index, group.length);
    markers.push({ id: plant.id, name: plant.name, lat: moved.lat, lng: moved.lng, href: plant.href, approximate: true });
  }
  return markers;
}
