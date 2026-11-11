"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

export function PlantMap({ points }: { points: { name: string; lat: number; lng: number; href: string }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: { remove: () => void } | undefined;
    let cancelled = false;
    (async () => {
      const leaflet = await import("leaflet");
      if (cancelled || !ref.current) return;
      const element = ref.current as HTMLDivElement & { _leaflet_id?: number };
      if (element._leaflet_id) return;
      const next = leaflet.map(element).setView([-16.8, -49.5], 7);
      leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap" }).addTo(next);
      for (const point of points) {
        leaflet.circleMarker([point.lat, point.lng], { radius: 9, color: "#12382c", fillColor: "#1c7a4d", fillOpacity: 0.9 }).addTo(next).bindPopup(`<a href="${point.href}">${point.name}</a>`);
      }
      map = next;
    })();
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [points]);
  return <div ref={ref} className="h-[520px] overflow-hidden rounded-3xl border border-line" />;
}
