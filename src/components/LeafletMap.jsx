'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';

const TREE_COLORS = {
  APPROVED: '#15803d',
  VERIFIED: '#0284c7',
  TAGGED: '#d97706',
  RETURNED: '#ea580c',
  REJECTED: '#dc2626',
  WITHDRAWN: '#e11d48',
};

export default function LeafletMap({
  boundaries = [],
  trees = [],
  nurseries = [],
  center = [19.6, 76.2],
  zoom = 6,
  heightClass = 'h-[480px]',
  onSelectTree = null,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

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
    const boundsPoints = [];

    // Draw Boundaries
    for (const b of boundaries) {
      if (!b.geometry) continue;
      const isDistrict = b.level === 'DISTRICT';
      const isState = b.level === 'STATE';
      const geoLayer = L.geoJSON(
        { type: 'Feature', geometry: b.geometry, properties: { name: b.name, level: b.level } },
        {
          style: {
            color: isState ? '#14532d' : isDistrict ? '#257643' : '#0d9488',
            weight: isState ? 2.5 : isDistrict ? 1.5 : 1.5,
            dashArray: isDistrict || isState ? undefined : '4 4',
            fillColor: isState ? 'transparent' : isDistrict ? '#dcfce7' : '#ccfbf1',
            fillOpacity: isState ? 0 : isDistrict ? 0.14 : 0.22,
          },
        }
      );
      geoLayer.bindTooltip(`${b.name}${b.nameMr ? ` (${b.nameMr})` : ''} • ${b.level}`);
      geoLayer.addTo(group);
    }

    // Draw Trees
    for (const t of trees) {
      const lat = t.deviceGps?.lat ?? t.location?.coordinates?.[1];
      const lng = t.deviceGps?.lng ?? t.location?.coordinates?.[0];
      if (typeof lat !== 'number' || typeof lng !== 'number') continue;

      boundsPoints.push([lat, lng]);
      const color = TREE_COLORS[t.status] || '#475569';
      const marker = L.circleMarker([lat, lng], {
        radius: t.status === 'APPROVED' ? 8 : 6.5,
        color: '#ffffff',
        weight: 2,
        fillColor: color,
        fillOpacity: 0.95,
      });

      const spName = t.speciesId?.englishName
        ? `${t.speciesId.englishName} (${t.speciesId.marathiName || ''})`
        : 'Mother Tree';

      marker.bindPopup(`
        <div style="font-family:system-ui,sans-serif;min-width:180px;">
          <div style="font-weight:700;color:#153e26;">${t.treeCode || 'Tree'}</div>
          <div style="font-size:12px;color:#334155;margin:2px 0;">${spName}</div>
          <div style="font-size:11px;color:#64748b;">Status: <b>${t.status}</b> • Score: <b>${t.originalScore?.total ?? '-'}</b></div>
          <div style="font-size:11px;color:#64748b;">${t.assignedDistrict || ''} ${t.assignedRange ? '/ ' + t.assignedRange : ''}</div>
          <a href="/trees/${t._id}" style="display:inline-block;margin-top:6px;font-size:12px;font-weight:600;color:#15803d;">Open Record &rarr;</a>
        </div>
      `);

      if (onSelectTree) {
        marker.on('click', () => onSelectTree(t));
      }
      marker.addTo(group);
    }

    // Draw Nurseries
    for (const n of nurseries) {
      const lat = n.location?.coordinates?.[1];
      const lng = n.location?.coordinates?.[0];
      if (typeof lat !== 'number' || typeof lng !== 'number') continue;
      boundsPoints.push([lat, lng]);

      const marker = L.circleMarker([lat, lng], {
        radius: 8,
        color: '#78350f',
        weight: 2,
        fillColor: '#f59e0b',
        fillOpacity: 0.95,
      });
      marker.bindPopup(`
        <div style="font-family:system-ui,sans-serif;">
          <div style="font-weight:700;color:#92400e;">Nursery: ${n.name}</div>
          <div style="font-size:12px;color:#475569;">Code: ${n.code} • ${n.district}</div>
          <div style="font-size:11px;color:#64748b;">Capacity: ${(n.capacitySaplings || 0).toLocaleString()} saplings</div>
        </div>
      `);
      marker.addTo(group);
    }

    if (boundsPoints.length > 0 && trees.length + nurseries.length <= 80) {
      try {
        map.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 12 });
      } catch {
        // keep default view
      }
    }
  }, [boundaries, trees, nurseries, onSelectTree]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-2xl border border-emerald-950/10 bg-slate-100 ${heightClass}`}
    />
  );
}
