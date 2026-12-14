import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export default function RoutePlannerMap({
  stops = [],
  campusStop,
  homeStop = null,
  routeCoords = [],
  interactive = false,
  clickMode = 'stop',
  onMapAddStop,
  onMapSetCampus,
  onMapSelectPoint,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  const clickStateRef = useRef({
    interactive,
    clickMode,
    onMapAddStop,
    onMapSetCampus,
    onMapSelectPoint,
  });
  clickStateRef.current = {
    interactive,
    clickMode,
    onMapAddStop,
    onMapSetCampus,
    onMapSelectPoint,
  };

  useEffect(() => {
    if (!containerRef.current) return undefined;

    const initialCenter = campusStop?.lat && campusStop?.lng
      ? [campusStop.lat, campusStop.lng]
      : [19.2543, 72.8529];

    const map = L.map(containerRef.current, { zoomControl: true }).setView(initialCenter, 13);
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    layerGroupRef.current = group;

    map.on('click', (ev) => {
      const cfg = clickStateRef.current;
      const point = {
        lat: Number(ev.latlng.lat.toFixed(6)),
        lng: Number(ev.latlng.lng.toFixed(6)),
      };
      if (cfg.onMapSelectPoint) {
        cfg.onMapSelectPoint(point);
        return;
      }
      if (!cfg.interactive) return;
      if (cfg.clickMode === 'campus') {
        cfg.onMapSetCampus?.(point);
      } else {
        cfg.onMapAddStop?.(point);
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const makeNumberPin = (bg, text) =>
      L.divIcon({
        className: 'ui-osm-pin',
        html: `<div style="background:${bg};color:#fff;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:12px;border:2.5px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.28);">${text}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

    const boundsPoints = [];

    if (homeStop?.lat && homeStop?.lng) {
      boundsPoints.push([homeStop.lat, homeStop.lng]);
      L.marker([homeStop.lat, homeStop.lng], { icon: makeNumberPin('#ff9500', 'H') })
        .addTo(group)
        .bindPopup(`<strong>Student Home:</strong> ${homeStop.name}`);
    }

    stops.forEach((s, idx) => {
      if (!s.lat || !s.lng) return;
      boundsPoints.push([s.lat, s.lng]);
      L.marker([s.lat, s.lng], { icon: makeNumberPin('#34c759', s.order || idx + 1) })
        .addTo(group)
        .bindPopup(`<strong>Stop #${s.order || idx + 1}:</strong> ${s.name}`);
    });

    if (campusStop?.lat && campusStop?.lng) {
      boundsPoints.push([campusStop.lat, campusStop.lng]);
      L.marker([campusStop.lat, campusStop.lng], { icon: makeNumberPin('#0071e3', 'S') })
        .addTo(group)
        .bindPopup(`<strong>School Campus:</strong> ${campusStop.name}`);
    }

    if (routeCoords.length >= 2) {
      const poly = L.polyline(routeCoords, {
        color: '#0071e3',
        weight: 5,
        opacity: 0.9,
      }).addTo(group);
      map.fitBounds(poly.getBounds(), { padding: [34, 34] });
    } else if (boundsPoints.length >= 2) {
      L.polyline(boundsPoints, {
        color: '#86868b',
        weight: 2.5,
        dashArray: '6 6',
        opacity: 0.7,
      }).addTo(group);
      map.fitBounds(boundsPoints, { padding: [36, 36] });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 13);
    }
  }, [stops, campusStop, homeStop, routeCoords]);

  const isStreet = routeCoords.length > stops.length + (homeStop ? 3 : 2);

  return (
    <div>
      <div
        ref={containerRef}
        className="ui-map-frame"
        style={{ cursor: interactive || onMapSelectPoint ? 'crosshair' : 'grab' }}
        aria-label="OpenStreetMap Bus Stop and Route Map"
      />
      {routeCoords.length >= 2 && (
        <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span className={`ui-badge ${isStreet ? 'ui-badge-green' : 'ui-badge-orange'}`}>
            {isStreet
              ? `Real Street-Following OSRM Route (${routeCoords.length} road geometry points)`
              : `Straight-Line Offline Fallback (${routeCoords.length} points — OSRM unreachable)`}
          </span>
        </div>
      )}
    </div>
  );
}
