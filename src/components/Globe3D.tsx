"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Globe, { type GlobeMethods } from "react-globe.gl";
import { MeshPhongMaterial } from "three";
import type { Feature, Geometry } from "geojson";
import type { CountryView } from "./WorldMap";

const NODATA = "#d9dee7";

export default function Globe3D(props: {
  features: Feature<Geometry, { name: string }>[];
  countries: Map<string, CountryView>;
  nameToIso: Record<string, string>;
  arcs: { from: string; to: string; n: number; p: [number, number] | null; q: [number, number] | null }[];
  onHover: (c: CountryView | null) => void;
  onOpen: (c: CountryView) => void;
}) {
  const { features, countries, nameToIso, arcs, onHover, onOpen } = props;
  const wrap = useRef<HTMLDivElement>(null);
  const globe = useRef<GlobeMethods | undefined>(undefined);
  const [width, setWidth] = useState(900);

  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth)); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const g = globe.current; if (!g) return;
    g.pointOfView({ lat: 25, lng: 10, altitude: 1.7 }, 0);
    const c = g.controls() as { autoRotate: boolean; autoRotateSpeed: number; enableZoom: boolean };
    c.autoRotate = true; c.autoRotateSpeed = 0.35; c.enableZoom = true;
  }, [width]);

  const material = useMemo(() => new MeshPhongMaterial({ color: "#eef1f6" }), []);
  const cv = (f: object) => countries.get(nameToIso[(f as Feature<Geometry, { name: string }>).properties.name]);
  const arcData = arcs.filter((a) => a.p && a.q).map((a) => ({ startLng: a.p![0], startLat: a.p![1], endLng: a.q![0], endLat: a.q![1], n: a.n }));

  return (
    <div ref={wrap} style={{ width: "100%", height: 470 }}>
      <Globe ref={globe} width={width} height={470} backgroundColor="rgba(0,0,0,0)"
        globeMaterial={material} showAtmosphere atmosphereColor="#9fb3d9" atmosphereAltitude={0.12}
        polygonsData={features} polygonAltitude={(f) => (cv(f) ? 0.018 : 0.006)}
        polygonCapColor={(f) => cv(f)?.color ?? NODATA} polygonSideColor={() => "rgba(16,32,43,0.15)"} polygonStrokeColor={() => "#ffffff"}
        polygonsTransitionDuration={600}
        polygonLabel={(f) => { const c = cv(f); return c ? `<b>${c.name}</b><br/>${c.label}` : (f as Feature<Geometry, { name: string }>).properties.name; }}
        onPolygonHover={(f) => onHover(f ? cv(f) ?? null : null)} onPolygonClick={(f) => { const c = cv(f); if (c) onOpen(c); }}
        arcsData={arcData} arcColor={() => ["rgba(14,124,123,0.25)", "rgba(14,124,123,0.95)"]} arcStroke={(a) => 0.4 + (a as { n: number }).n * 0.12}
        arcDashLength={0.5} arcDashGap={0.15} arcDashAnimateTime={2400} arcAltitudeAutoScale={0.4} />
    </div>
  );
}
