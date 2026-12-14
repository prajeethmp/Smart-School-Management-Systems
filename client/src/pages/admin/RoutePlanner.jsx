import React, { useEffect, useState } from 'react';
import { Home, MapPin, Navigation, Plus, Route, Search, Sparkles, Trash2 } from 'lucide-react';
import { apiRequest } from '../../services/api';
import RoutePlannerMap from '../../components/RoutePlannerMap';

const DEFAULT_CAMPUS = {
  name: 'Rustomjee Cambridge Campus',
  lat: 19.2543,
  lng: 72.8529,
};

export default function RoutePlanner() {
  const [savedRoutes, setSavedRoutes] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [clickMode, setClickMode] = useState('stop');
  const [routeName, setRouteName] = useState('');
  const [busCode, setBusCode] = useState('');
  const [campusStop, setCampusStop] = useState(DEFAULT_CAMPUS);
  const [stops, setStops] = useState([]);
  const [stopNameInput, setStopNameInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [optimizationPreview, setOptimizationPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const runOptimize = async (nextStops, nextCampus) => {
    if (!nextStops || nextStops.length < 1) {
      setOptimizationPreview(null);
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest('/admin/routes/optimize', {
        method: 'POST',
        body: { stops: nextStops, campusStop: nextCampus },
      });
      setStops(res.optimizedStops);
      setOptimizationPreview(res);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const loadRoutes = async () => {
    const [routesData, studs] = await Promise.all([
      apiRequest('/admin/routes'),
      apiRequest('/admin/students'),
    ]);
    setSavedRoutes(routesData);
    setStudents(studs.filter((s) => s.address));
    if (routesData[0] && stops.length === 0) {
      const first = routesData[0];
      setCampusStop(first.campusStop || DEFAULT_CAMPUS);
      setStops(first.stops || []);
      setOptimizationPreview({
        optimizedStops: first.stops || [],
        campusStop: first.campusStop,
        routeCoords: first.routeCoords || [],
        totalDistanceKm: first.totalDistanceKm,
        estimatedRoadMinutes: first.estimatedRoadMinutes,
        distanceSavedKm: first.distanceSavedKm,
        roadSummary: first.roadSummary || [],
        optimizationSource: first.optimizationSource,
      });
    }
  };

  useEffect(() => {
    loadRoutes().catch((e) => setNotice({ type: 'error', text: e.message }));
  }, []);

  const handleSearchOsm = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    const res = await apiRequest(`/common/geocode?q=${encodeURIComponent(searchQuery.trim())}`);
    setSearchResults(res);
    if (res.length === 0) {
      setNotice({ type: 'warning', text: 'No OpenStreetMap matches found. Try adding area & city or click directly on the map.' });
    }
  };

  const handleAddStudentAddressStop = async () => {
    const stu = students.find((s) => s._id === selectedStudentId);
    if (!stu?.address) return;
    setBusy(true);
    setNotice(null);
    try {
      const matches = await apiRequest(`/common/geocode?q=${encodeURIComponent(stu.address)}`);
      if (!matches.length) {
        setNotice({ type: 'warning', text: `Could not geocode address for ${stu.name}: "${stu.address}"` });
        setBusy(false);
        return;
      }
      const nextStops = [
        ...stops,
        { name: `${stu.name} (${stu.address.split(',')[0]})`, lat: matches[0].lat, lng: matches[0].lng },
      ];
      setSelectedStudentId('');
      await runOptimize(nextStops, campusStop);
      setNotice({ type: 'success', text: `Marked ${stu.name}'s address and updated best OSRM route.` });
    } finally {
      setBusy(false);
    }
  };

  const addStopFromPlace = async (place) => {
    const shortName = stopNameInput.trim() || place.displayName.split(',')[0];
    setStopNameInput('');
    setSearchResults([]);
    if (clickMode === 'campus') {
      const nextCampus = { name: shortName, lat: place.lat, lng: place.lng };
      setCampusStop(nextCampus);
      await runOptimize(stops, nextCampus);
    } else {
      const nextStops = [...stops, { name: shortName, lat: place.lat, lng: place.lng }];
      await runOptimize(nextStops, campusStop);
    }
  };

  const handleMapAddStop = async (pt) => {
    const name = stopNameInput.trim() || `Marked Stop ${stops.length + 1}`;
    setStopNameInput('');
    const nextStops = [...stops, { name, lat: pt.lat, lng: pt.lng }];
    await runOptimize(nextStops, campusStop);
  };

  const handleMapSetCampus = async (pt) => {
    const name = stopNameInput.trim() || campusStop.name || 'School Campus';
    setStopNameInput('');
    const nextCampus = { name, lat: pt.lat, lng: pt.lng };
    setCampusStop(nextCampus);
    await runOptimize(stops, nextCampus);
  };

  const removeStop = async (idx) => {
    const nextStops = stops.filter((_, i) => i !== idx);
    setStops(nextStops);
    await runOptimize(nextStops, campusStop);
  };

  const handleFindBestRoute = async () => {
    if (stops.length < 1) {
      setNotice({ type: 'warning', text: 'Mark at least 1 bus stop on OpenStreetMap first.' });
      return;
    }
    await runOptimize(stops, campusStop);
  };

  const handleSaveRoute = async (e) => {
    e.preventDefault();
    if (!routeName.trim() || stops.length < 1) {
      setNotice({ type: 'warning', text: 'Enter a route name and mark at least 1 bus stop.' });
      return;
    }
    setBusy(true);
    try {
      const created = await apiRequest('/admin/routes', {
        method: 'POST',
        body: { routeName, busCode, stops, campusStop },
      });
      setNotice({ type: 'success', text: `Saved optimal street-following route "${created.routeName}" (${created.totalDistanceKm} km).` });
      setRouteName('');
      setBusCode('');
      const refreshed = await apiRequest('/admin/routes');
      setSavedRoutes(refreshed);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleLoadSaved = (r) => {
    setCampusStop(r.campusStop || DEFAULT_CAMPUS);
    setStops(r.stops || []);
    setOptimizationPreview({
      optimizedStops: r.stops || [],
      campusStop: r.campusStop,
      routeCoords: r.routeCoords || [],
      totalDistanceKm: r.totalDistanceKm,
      estimatedRoadMinutes: r.estimatedRoadMinutes,
      distanceSavedKm: r.distanceSavedKm,
      roadSummary: r.roadSummary || [],
      optimizationSource: r.optimizationSource,
    });
    setNotice({ type: 'info', text: `Viewing optimal street route: ${r.routeName}` });
  };

  const handleDeleteSaved = async (id) => {
    await apiRequest(`/admin/routes/${id}`, { method: 'DELETE' });
    const refreshed = await apiRequest('/admin/routes');
    setSavedRoutes(refreshed);
  };

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Bus Stop Marking &amp; Best Route Finder</h1>
          <p className="ui-page-subtitle">
            Powered by free OpenStreetMap (Nominatim + OSRM). Mark stops or student home addresses to compute true street-following shortest driving routes.
          </p>
        </div>
      </div>

      {notice && <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>{notice.text}</div>}

      <div className="ui-route-layout" style={{ marginBottom: 22 }}>
        <section className="ui-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="ui-segmented" role="tablist" style={{ width: '100%' }}>
            <button
              type="button"
              className={`ui-segmented-btn ${clickMode === 'stop' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setClickMode('stop')}
            >
              <MapPin size={14} /> Mark Bus Stop
            </button>
            <button
              type="button"
              className={`ui-segmented-btn ${clickMode === 'campus' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setClickMode('campus')}
            >
              <Navigation size={14} /> Set Campus Pin
            </button>
          </div>

          <div className="ui-field">
            <label className="ui-label">Label for Next Stop / Pin (Optional)</label>
            <input
              className="ui-input"
              placeholder={clickMode === 'campus' ? 'School Campus Name' : 'e.g. IC Colony Bus Stop'}
              value={stopNameInput}
              onChange={(e) => setStopNameInput(e.target.value)}
            />
          </div>

          <form onSubmit={handleSearchOsm} style={{ display: 'flex', gap: 8 }}>
            <input
              className="ui-input"
              placeholder="Search OSM address (e.g. Malad West, Mumbai)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit" className="ui-btn ui-btn-tinted ui-btn-sm">
              <Search size={14} /> Find
            </button>
          </form>

          {searchResults.length > 0 && (
            <div className="ui-inset-group">
              {searchResults.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="ui-inset-row"
                  style={{ width: '100%', background: 'transparent', borderLeft: 'none', borderRight: 'none', textAlign: 'left', cursor: 'pointer' }}
                  onClick={() => addStopFromPlace(p)}
                >
                  <span style={{ fontSize: 12.5 }}>{p.displayName}</span>
                  <Plus size={14} color="#0071e3" />
                </button>
              ))}
            </div>
          )}

          {students.length > 0 && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <select
                className="ui-select"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
              >
                <option value="">Mark Student Home Address...</option>
                {students.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} — {s.address}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="ui-btn ui-btn-tinted ui-btn-sm"
                disabled={!selectedStudentId || busy}
                onClick={handleAddStudentAddressStop}
              >
                <Home size={14} /> Add
              </button>
            </div>
          )}

          <div style={{ padding: 10, borderRadius: 12, background: 'var(--ui-canvas)', fontSize: 12.5 }}>
            <strong>School Campus (Destination):</strong> {campusStop.name}{' '}
            <span className="ui-muted">({campusStop.lat}, {campusStop.lng})</span>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span className="ui-label">Marked Bus Stops ({stops.length})</span>
              {stops.length > 0 && (
                <button
                  type="button"
                  className="ui-btn ui-btn-secondary ui-btn-sm"
                  onClick={() => {
                    setStops([]);
                    setOptimizationPreview(null);
                  }}
                >
                  Clear All
                </button>
              )}
            </div>
            <div className="ui-inset-group">
              {stops.map((s, idx) => (
                <div key={`${s.lat}-${s.lng}-${idx}`} className="ui-inset-row" style={{ padding: '9px 12px' }}>
                  <div>
                    <span className="ui-badge ui-badge-green" style={{ marginRight: 6 }}>#{s.order || idx + 1}</span>
                    <strong style={{ fontSize: 13 }}>{s.name}</strong>
                    <div className="ui-muted" style={{ fontSize: 11 }}>{s.lat}, {s.lng}</div>
                  </div>
                  <button type="button" className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => removeStop(idx)}>
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              {stops.length === 0 && (
                <div style={{ padding: 14, textAlign: 'center' }} className="ui-muted">
                  Click on the OpenStreetMap, search a place, or pick a student address above.
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            className="ui-btn ui-btn-tinted"
            disabled={busy || stops.length === 0}
            onClick={handleFindBestRoute}
          >
            <Sparkles size={15} /> {busy ? 'Routing via OSRM...' : 'Re-Optimize Best Route (OSRM)'}
          </button>

          <form onSubmit={handleSaveRoute} style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 10, borderTop: '1px solid var(--ui-border)' }}>
            <div className="ui-grid-2">
              <input className="ui-input" placeholder="Route Name" value={routeName} onChange={(e) => setRouteName(e.target.value)} required />
              <input className="ui-input" placeholder="Code (e.g. Route-03)" value={busCode} onChange={(e) => setBusCode(e.target.value)} />
            </div>
            <button type="submit" className="ui-btn ui-btn-primary" disabled={busy || stops.length === 0}>
              <Route size={15} /> Save Optimal Route Plan
            </button>
          </form>
        </section>

        <section className="ui-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h2 className="ui-section-title">OpenStreetMap Stop &amp; Optimal Route Canvas</h2>
              <p className="ui-muted">
                Routes automatically calculate real street-following paths via OSRM each time you add or reorder stops.
              </p>
            </div>
            {optimizationPreview && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <span className="ui-badge ui-badge-blue">{optimizationPreview.totalDistanceKm} km</span>
                <span className="ui-badge ui-badge-green">~{optimizationPreview.estimatedRoadMinutes} min drive</span>
                {optimizationPreview.distanceSavedKm > 0 && (
                  <span className="ui-badge ui-badge-purple">Saved {optimizationPreview.distanceSavedKm} km</span>
                )}
              </div>
            )}
          </div>

          <RoutePlannerMap
            stops={stops}
            campusStop={campusStop}
            routeCoords={optimizationPreview?.routeCoords || []}
            interactive
            clickMode={clickMode}
            onMapAddStop={handleMapAddStop}
            onMapSetCampus={handleMapSetCampus}
          />

          {optimizationPreview?.roadSummary?.length > 0 && (
            <div className="ui-muted" style={{ marginTop: 10, fontSize: 12.5 }}>
              <strong>Streets Followed:</strong> {optimizationPreview.roadSummary.join(' → ')}
            </div>
          )}
        </section>
      </div>

      <section className="ui-card">
        <h2 className="ui-section-title" style={{ marginBottom: 12 }}>Saved Optimal Bus Routes ({savedRoutes.length})</h2>
        <div className="ui-inset-group">
          {savedRoutes.map((r) => (
            <div key={r._id} className="ui-inset-row">
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                  <strong>{r.routeName}</strong>
                  {r.busCode && <span className="ui-badge ui-badge-gray">{r.busCode}</span>}
                  <span className="ui-badge ui-badge-blue">{r.totalDistanceKm} km · ~{r.estimatedRoadMinutes} min</span>
                  {r.distanceSavedKm > 0 && <span className="ui-badge ui-badge-green">Saved {r.distanceSavedKm} km</span>}
                </div>
                <div className="ui-muted">
                  Stops: {(r.stops || []).map((s, i) => `#${s.order || i + 1} ${s.name}`).join(' → ')} → {r.campusStop?.name}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="ui-btn ui-btn-tinted ui-btn-sm" onClick={() => handleLoadSaved(r)}>
                  View on Map
                </button>
                <button type="button" className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => handleDeleteSaved(r._id)}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
