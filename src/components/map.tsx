"use client";

import "leaflet/dist/leaflet.css";
import { Maximize2 } from "lucide-react";
import { useEffect, useRef } from "react";

export function PlantMap({ points, className = "h-[520px]" }: { points: { name: string; lat: number; lng: number; href: string; approximate?: boolean }[]; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let map: { remove: () => void; invalidateSize: () => void } | undefined;
    let cancelled = false;
    (async () => {
      const leaflet = await import("leaflet");
      if (cancelled || !ref.current) return;
      const element = ref.current as HTMLDivElement & { _leaflet_id?: number };
      if (element._leaflet_id) return;
      const next = leaflet.map(element, { zoomControl: true });
      const goias: [number, number] = [-15.9, -49.6];
      next.setView(goias, 6);
      const attribution = "Tiles © Esri — Esri, DeLorme, NAVTEQ";
      leaflet.tileLayer("https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
        attribution,
        maxZoom: 16,
      }).addTo(next);
      leaflet.tileLayer("https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}", {
        attribution,
        maxZoom: 16,
      }).addTo(next);
      const icon = leaflet.divIcon({
        className: "",
        html: `<span style="display:block;width:16px;height:16px;border-radius:999px;background:#0692e3;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45)"></span>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      for (const point of points) {
        const safeName = point.name.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[char] || char));
        const note = point.approximate ? "<br>local aproximado (centro da cidade)" : "";
        const marker = leaflet.marker([point.lat, point.lng], { icon }).addTo(next);
        marker.bindPopup(`<a href="${point.href}">${safeName}</a>${note}`);
        if (point.approximate) marker.bindTooltip("local aproximado (centro da cidade)", { direction: "top", offset: [0, -8] });
        marker.on("click", () => {
          window.location.href = point.href;
        });
      }
      if (points.length > 1) next.fitBounds(points.map((point) => [point.lat, point.lng] as [number, number]), { padding: [24, 24] });
      else if (points.length === 1) next.setView([points[0].lat, points[0].lng], 11);
      map = next;
    })();
    return () => {
      cancelled = true;
      map?.remove();
      if (ref.current) delete (ref.current as HTMLDivElement & { _leaflet_id?: number })._leaflet_id;
    };
  }, [points]);
  return (
    <div ref={box} className={`relative overflow-hidden rounded-lg border border-border ${className}`}>
      <div ref={ref} className="h-full w-full" />
      <button
        type="button"
        aria-label="Tela cheia"
        className="absolute right-2 top-2 z-[500] grid h-8 w-8 place-items-center rounded-md border border-white/20 bg-black/50 text-white"
        onClick={() => {
          const node = box.current;
          if (!node) return;
          if (document.fullscreenElement) void document.exitFullscreen();
          else void node.requestFullscreen();
        }}
      >
        <Maximize2 size={14} />
      </button>
    </div>
  );
}
