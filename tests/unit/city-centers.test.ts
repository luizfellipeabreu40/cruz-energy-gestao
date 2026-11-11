import { describe, expect, it } from "vitest";
import { cityCenter, plantMarkers } from "@/domain/city-centers";

describe("centro da cidade no mapa", () => {
  it("reconhece as sedes pedidas, com ou sem acento", () => {
    expect(cityCenter("Inhumas")).toEqual({ lat: -16.3578, lng: -49.4961 });
    expect(cityCenter("Pirenópolis")?.lat).toBeCloseTo(-15.8507, 3);
    expect(cityCenter("Anápolis")).toEqual(cityCenter("Anapolis"));
    expect(cityCenter("Interlândia")).not.toBeNull();
    expect(cityCenter("Cidade que não existe")).toBeNull();
  });

  it("mantém coordenada própria e afasta usinas da mesma cidade", () => {
    const markers = plantMarkers([
      { id: "a", name: "Com coordenada", city: "Anápolis", latitude: -16.1, longitude: -48.9, href: "/usinas/a" },
      { id: "b", name: "Uma", city: "Anápolis", latitude: null, longitude: null, href: "/usinas/b" },
      { id: "c", name: "Outra", city: "Anápolis", latitude: null, longitude: null, href: "/usinas/c" },
      { id: "d", name: "Sem sede", city: "Lugar Nenhum", latitude: null, longitude: null, href: "/usinas/d" },
    ]);
    const own = markers.find((item) => item.id === "a");
    const first = markers.find((item) => item.id === "b");
    const second = markers.find((item) => item.id === "c");
    expect(own).toMatchObject({ lat: -16.1, lng: -48.9, approximate: false });
    expect(markers.find((item) => item.id === "d")).toBeUndefined();
    expect(first?.approximate).toBe(true);
    expect(second?.approximate).toBe(true);
    expect(first && second && (first.lat !== second.lat || first.lng !== second.lng)).toBe(true);
    expect(first && Math.abs(first.lat - (cityCenter("Anápolis")?.lat ?? 0))).toBeLessThan(0.02);
  });
});
