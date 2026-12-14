import React, { useEffect, useState } from 'react';
import { Home, MapPin, Navigation, Route } from 'lucide-react';
import { apiRequest } from '../../services/api';
import RoutePlannerMap from '../../components/RoutePlannerMap';

export default function StudentRoutes() {
  const [routes, setRoutes] = useState([]);
  const [selected, setSelected] = useState(null);
  const [addressInput, setAddressInput] = useState('');
  const [personalRoute, setPersonalRoute] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    apiRequest('/student/routes').then((data) => {
      const list = Array.isArray(data) ? data : data.routes || [];
      setRoutes(list);
      setSelected(list[0] || null);
      if (data?.studentAddress) {
        setAddressInput(data.studentAddress);
      }
    });
  }, []);

  const handleRouteFromAddress = async (e) => {
    e.preventDefault();
    if (!addressInput.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest('/student/routes/from-address', {
        method: 'POST',
        body: { addressText: addressInput.trim() },
      });
      setPersonalRoute(res);
      setSelected(null);
      setNotice({
        type: 'success',
        text: `Calculated optimal road route from your address to ${res.campusStop.name} (${res.totalDistanceKm} km · ~${res.estimatedRoadMinutes} min).`,
      });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleClickMapForHome = async (pt) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest('/student/routes/from-address', {
        method: 'POST',
        body: { homeCoords: pt, addressText: addressInput.trim() || `Pinned Home (${pt.lat}, ${pt.lng})` },
      });
      setPersonalRoute(res);
      setSelected(null);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const activeStops = personalRoute ? personalRoute.viaStops || [] : selected?.stops || [];
  const activeCampus = personalRoute ? personalRoute.campusStop : selected?.campusStop;
  const activeHome = personalRoute ? personalRoute.homeStop : null;
  const activeCoords = personalRoute ? personalRoute.routeCoords || [] : selected?.routeCoords || [];

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Bus Stops &amp; Best Route to School</h1>
          <p className="ui-page-subtitle">
            Find the optimal street-following route from your home address to school or inspect marked campus bus stops on OpenStreetMap.
          </p>
        </div>
      </div>

      {notice && <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>{notice.text}</div>}

      <section className="ui-card" style={{ marginBottom: 18 }}>
        <h2 className="ui-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <Home size={17} color="#ff9500" />
          Find Optimal Road Route From Your Address to School
        </h2>
        <form onSubmit={handleRouteFromAddress} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            className="ui-input"
            style={{ flex: 1, minWidth: 260 }}
            placeholder="Enter home address (e.g. Link Road, Malad West, Mumbai) or click anywhere on map"
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            required
          />
          <button type="submit" className="ui-btn ui-btn-primary" disabled={busy}>
            <Navigation size={15} /> {busy ? 'Finding Street Route...' : 'Find Best Route to School'}
          </button>
        </form>

        {personalRoute && (
          <div style={{ marginTop: 12, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="ui-badge ui-badge-blue">
              Best Path: {personalRoute.totalDistanceKm} km (~{personalRoute.estimatedRoadMinutes} min)
            </span>
            {personalRoute.nearestStop && (
              <span className="ui-badge ui-badge-green">
                Nearest Bus Stop: {personalRoute.nearestStop.name} ({personalRoute.nearestStop.approxKmFromHome} km from home)
              </span>
            )}
            {personalRoute.viaBusStopComparisonKm !== null && (
              <span className="ui-badge ui-badge-purple">
                Direct: {personalRoute.directComparisonKm} km · Via Bus Stop: {personalRoute.viaBusStopComparisonKm} km
              </span>
            )}
          </div>
        )}
      </section>

      <div className="ui-route-layout">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {routes.map((r) => {
            const active = !personalRoute && selected?._id === r._id;
            return (
              <div
                key={r._id}
                className="ui-card"
                style={{
                  cursor: 'pointer',
                  padding: 16,
                  borderColor: active ? 'var(--ui-blue)' : 'var(--ui-border)',
                  background: active ? 'rgba(0, 113, 227, 0.04)' : '#ffffff',
                }}
                onClick={() => {
                  setPersonalRoute(null);
                  setSelected(r);
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Route size={16} color="#0071e3" /> {r.routeName}
                  </strong>
                  {r.busCode && <span className="ui-badge ui-badge-gray">{r.busCode}</span>}
                </div>
                <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                  <span className="ui-badge ui-badge-blue">{r.totalDistanceKm} km</span>
                  <span className="ui-badge ui-badge-green">~{r.estimatedRoadMinutes} min route</span>
                </div>
                <div className="ui-muted" style={{ fontSize: 12.5 }}>
                  {(r.stops || []).map((s, i) => (
                    <div key={i} style={{ marginTop: 3 }}>
                      <MapPin size={11} style={{ verticalAlign: 'middle' }} /> Stop #{s.order || i + 1}: {s.name}
                    </div>
                  ))}
                  <div style={{ marginTop: 4, fontWeight: 600, color: 'var(--ui-blue)' }}>
                    → Destination: {r.campusStop?.name}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="ui-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h2 className="ui-section-title">
                {personalRoute
                  ? `Optimal Road Route from ${personalRoute.homeStop.name}`
                  : selected
                    ? selected.routeName
                    : 'OpenStreetMap Route Viewer'}
              </h2>
              <p className="ui-muted">
                Click anywhere on the map to test a custom home pickup point, or pick a saved school route on the left.
              </p>
            </div>
            {(personalRoute || selected) && (
              <span className="ui-badge ui-badge-blue">
                {personalRoute ? personalRoute.totalDistanceKm : selected.totalDistanceKm} km
              </span>
            )}
          </div>

          <RoutePlannerMap
            stops={activeStops}
            campusStop={activeCampus}
            homeStop={activeHome}
            routeCoords={activeCoords}
            interactive={false}
            onMapSelectPoint={handleClickMapForHome}
          />

          {(personalRoute?.roadSummary?.length > 0 || selected?.roadSummary?.length > 0) && (
            <div className="ui-muted" style={{ marginTop: 10, fontSize: 12.5 }}>
              <strong>Streets Followed:</strong>{' '}
              {(personalRoute?.roadSummary || selected?.roadSummary || []).join(' → ')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
