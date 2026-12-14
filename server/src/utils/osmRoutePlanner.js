function haversineKm(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

const OSRM_HOSTS = [
  'https://router.project-osrm.org',
  'https://routing.openstreetmap.de/routed-car',
];

async function searchOsmPlaces(query) {
  if (!query || !query.trim()) return [];
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(query.trim())}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'SmartSchoolOS/2.0 (OpenStreetMap Route Planner)' },
    });
    if (!res.ok) return [];
    const items = await res.json();
    return items.map((item) => ({
      displayName: item.display_name,
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon),
    }));
  } catch {
    return [];
  }
}

function pathDistanceWithMatrix(orderIndices, matrix, campusIdx) {
  let total = 0;
  for (let i = 0; i < orderIndices.length - 1; i += 1) {
    total += matrix[orderIndices[i]][orderIndices[i + 1]];
  }
  total += matrix[orderIndices[orderIndices.length - 1]][campusIdx];
  return total;
}

/**
 * Find the shortest open-TSP tour across all marked bus stops ending at the school campus.
 */
function solveBestStopOrder(stops, campus, distanceMatrix = null) {
  const n = stops.length;
  if (n <= 1) return stops.map((s, idx) => ({ ...s, order: idx + 1 }));

  const points = [...stops, campus];
  const campusIdx = n;
  const matrix =
    distanceMatrix ||
    points.map((p1) => points.map((p2) => haversineKm(p1, p2)));

  let bestOrder = null;
  let bestCost = Infinity;

  for (let start = 0; start < n; start += 1) {
    const visited = new Set([start]);
    const order = [start];
    while (order.length < n) {
      const curr = order[order.length - 1];
      let nextIdx = -1;
      let minDist = Infinity;
      for (let cand = 0; cand < n; cand += 1) {
        if (!visited.has(cand) && matrix[curr][cand] < minDist) {
          minDist = matrix[curr][cand];
          nextIdx = cand;
        }
      }
      visited.add(nextIdx);
      order.push(nextIdx);
    }

    let improved = true;
    while (improved) {
      improved = false;
      for (let i = 0; i < n - 1; i += 1) {
        for (let j = i + 1; j < n; j += 1) {
          const candidate = [
            ...order.slice(0, i),
            ...order.slice(i, j + 1).reverse(),
            ...order.slice(j + 1),
          ];
          const candCost = pathDistanceWithMatrix(candidate, matrix, campusIdx);
          const currCost = pathDistanceWithMatrix(order, matrix, campusIdx);
          if (candCost + 1e-6 < currCost) {
            order.splice(0, order.length, ...candidate);
            improved = true;
          }
        }
      }
    }

    const totalCost = pathDistanceWithMatrix(order, matrix, campusIdx);
    if (totalCost < bestCost) {
      bestCost = totalCost;
      bestOrder = order;
    }
  }

  return bestOrder.map((origIdx, seqIdx) => ({
    ...stops[origIdx],
    order: seqIdx + 1,
  }));
}

async function fetchOsrmMatrix(points) {
  const coordStr = points.map((p) => `${p.lng},${p.lat}`).join(';');
  for (const host of OSRM_HOSTS) {
    try {
      const res = await fetch(`${host}/table/v1/driving/${coordStr}?annotations=distance`);
      if (!res.ok) continue;
      const data = await res.json();
      if (data?.distances?.length) {
        return data.distances.map((row) =>
          row.map((meters) => (meters == null ? 999999 : meters / 1000))
        );
      }
    } catch {
      // try next OSRM host
    }
  }
  return null;
}

async function fetchOsrmDrivingRoute(orderedPoints) {
  const coordStr = orderedPoints.map((p) => `${p.lng},${p.lat}`).join(';');
  for (const host of OSRM_HOSTS) {
    try {
      const url = `${host}/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=true`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      const route = data?.routes?.[0];
      if (!route?.geometry?.coordinates?.length) continue;

      const roadNames = [];
      for (const leg of route.legs || []) {
        for (const step of leg.steps || []) {
          if (step.name && step.name.trim() && roadNames[roadNames.length - 1] !== step.name.trim()) {
            roadNames.push(step.name.trim());
          }
        }
      }

      return {
        routeCoords: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
        totalDistanceKm: Number((route.distance / 1000).toFixed(2)),
        estimatedRoadMinutes: Math.max(1, Math.round(route.duration / 60)),
        roadSummary: roadNames.slice(0, 8),
      };
    } catch {
      // try next OSRM host
    }
  }
  return null;
}

async function optimizeStopsAndFindBestRoute({ stops, campusStop }) {
  const cleanStops = (stops || []).map((s, idx) => ({
    name: String(s.name || `Stop ${idx + 1}`).trim(),
    lat: Number(s.lat),
    lng: Number(s.lng),
  }));
  const campus = {
    name: String(campusStop?.name || 'School Campus').trim(),
    lat: Number(campusStop?.lat),
    lng: Number(campusStop?.lng),
  };

  const allPoints = [...cleanStops, campus];
  const osrmMatrix = await fetchOsrmMatrix(allPoints);
  const optimizedStops = solveBestStopOrder(cleanStops, campus, osrmMatrix);

  const fallbackMatrix =
    osrmMatrix || allPoints.map((p1) => allPoints.map((p2) => haversineKm(p1, p2)));
  const originalIndices = cleanStops.map((_, i) => i);
  const originalDistKm = pathDistanceWithMatrix(originalIndices, fallbackMatrix, cleanStops.length);

  const optimizedIndices = optimizedStops.map((opt) =>
    cleanStops.findIndex((orig) => orig.lat === opt.lat && orig.lng === opt.lng && orig.name === opt.name)
  );
  const optimizedMatrixDistKm = pathDistanceWithMatrix(optimizedIndices, fallbackMatrix, cleanStops.length);

  const osrmRoute = await fetchOsrmDrivingRoute([...optimizedStops, campus]);

  if (osrmRoute) {
    const saved = Math.max(0, Number((originalDistKm - osrmRoute.totalDistanceKm).toFixed(2)));
    return {
      optimizedStops,
      campusStop: campus,
      routeCoords: osrmRoute.routeCoords,
      totalDistanceKm: osrmRoute.totalDistanceKm,
      estimatedRoadMinutes: osrmRoute.estimatedRoadMinutes,
      roadSummary: osrmRoute.roadSummary,
      distanceSavedKm: osrmMatrix ? Math.max(0, Number((originalDistKm - optimizedMatrixDistKm).toFixed(2))) : saved,
      optimizationSource: osrmMatrix ? 'osrm-table+route' : 'osrm-route',
      isStreetFollowing: osrmRoute.routeCoords.length > optimizedStops.length + 2,
    };
  }

  const fallbackCoords = [...optimizedStops, campus].map((p) => [p.lat, p.lng]);
  const distKm = Number(optimizedMatrixDistKm.toFixed(2));
  return {
    optimizedStops,
    campusStop: campus,
    routeCoords: fallbackCoords,
    totalDistanceKm: distKm,
    estimatedRoadMinutes: Math.max(2, Math.round((distKm / 26) * 60)),
    roadSummary: [],
    distanceSavedKm: Math.max(0, Number((originalDistKm - optimizedMatrixDistKm).toFixed(2))),
    optimizationSource: 'haversine-straight-fallback',
    isStreetFollowing: false,
  };
}

/**
 * Computes the optimal street-following route from a student's home address to school,
 * comparing a direct road route vs boarding the nearest marked school bus stop.
 */
async function findBestRouteFromStudentAddress({ addressText, homeCoords, routes, defaultCampus }) {
  let home = homeCoords;
  let resolvedName = addressText || 'Student Home';

  if ((!home?.lat || !home?.lng) && addressText) {
    const matches = await searchOsmPlaces(addressText);
    if (matches.length > 0) {
      home = { lat: matches[0].lat, lng: matches[0].lng };
      resolvedName = addressText;
    }
  }

  if (!home?.lat || !home?.lng) {
    return { error: 'Could not find that address on OpenStreetMap. Try including area & city (e.g. "Malad West, Mumbai") or click the map.' };
  }

  const campus = routes?.[0]?.campusStop || defaultCampus || {
    name: 'Rustomjee Cambridge Campus',
    lat: 19.2543,
    lng: 72.8529,
  };

  // Find nearest marked bus stop across all school routes
  let nearestStop = null;
  let nearestRoute = null;
  let nearestDist = Infinity;

  for (const r of routes || []) {
    for (const st of r.stops || []) {
      const d = haversineKm(home, st);
      if (d < nearestDist) {
        nearestDist = d;
        nearestStop = st;
        nearestRoute = r;
      }
    }
  }

  // Compute street-following road path: Home -> Campus (direct) AND Home -> Nearest Bus Stop -> subsequent stops -> Campus
  const directRoad = await fetchOsrmDrivingRoute([home, campus]);

  let viaStopRoad = null;
  let viaStopsOrdered = [];
  if (nearestStop && nearestRoute) {
    const stopIdx = (nearestRoute.stops || []).findIndex(
      (s) => s.name === nearestStop.name && Number(s.lat) === Number(nearestStop.lat)
    );
    const remainingStops = stopIdx >= 0 ? nearestRoute.stops.slice(stopIdx) : [nearestStop];
    viaStopsOrdered = remainingStops;
    viaStopRoad = await fetchOsrmDrivingRoute([home, ...remainingStops, campus]);
  }

  // Pick shortest road distance between direct vs via nearest pickup stop (or return both for comparison!)
  const directDist = directRoad?.totalDistanceKm ?? Number(haversineKm(home, campus).toFixed(2));
  const viaDist = viaStopRoad?.totalDistanceKm ?? null;
  const preferDirect = !viaStopRoad || directDist <= viaDist;

  const chosen = preferDirect ? directRoad : viaStopRoad;
  const routeCoords = chosen?.routeCoords || (
    preferDirect
      ? [[home.lat, home.lng], [campus.lat, campus.lng]]
      : [[home.lat, home.lng], ...viaStopsOrdered.map((s) => [s.lat, s.lng]), [campus.lat, campus.lng]]
  );

  return {
    homeStop: { name: resolvedName, lat: Number(home.lat), lng: Number(home.lng) },
    campusStop: campus,
    mode: preferDirect ? 'direct-optimal-road' : 'via-nearest-bus-stop',
    nearestStop: nearestStop ? { ...nearestStop, routeName: nearestRoute?.routeName, approxKmFromHome: Number(nearestDist.toFixed(2)) } : null,
    viaStops: preferDirect ? [] : viaStopsOrdered,
    routeCoords,
    totalDistanceKm: chosen?.totalDistanceKm ?? directDist,
    estimatedRoadMinutes: chosen?.estimatedRoadMinutes ?? Math.max(2, Math.round((directDist / 25) * 60)),
    roadSummary: chosen?.roadSummary || [],
    isStreetFollowing: routeCoords.length > 4,
    directComparisonKm: directDist,
    viaBusStopComparisonKm: viaDist,
  };
}

module.exports = {
  searchOsmPlaces,
  optimizeStopsAndFindBestRoute,
  findBestRouteFromStudentAddress,
};
