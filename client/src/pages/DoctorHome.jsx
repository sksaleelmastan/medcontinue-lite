import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import api, { errorMessage } from '../api';

export default function DoctorHome() {
  const { user, logout } = useAuth();
  const [patients, setPatients] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [p, a] = await Promise.all([
        api.get('/doctor/patients'),
        api.get('/alerts?status=open'),
      ]);
      setPatients(p.data.patients);
      setAlerts(a.data.alerts);
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function updateAlert(id, status) {
    try {
      await api.patch(`/alerts/${id}`, { status });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="card">
      <div className="row">
        <h1>Dr {user?.name?.replace(/^Dr\s+/, '')}</h1>
        <span>
          <Link to="/doctor/new-plan">
            <button>New plan</button>
          </Link>{' '}
          <button className="secondary" onClick={logout}>Sign out</button>
        </span>
      </div>

      {loading && <p className="muted">Loading...</p>}
      {error && <p className="error">{error}</p>}

      <h2>Patients (needing attention first)</h2>
      {!loading && patients.length === 0 && <p className="muted">No patients with an active plan yet.</p>}
      <ul className="list">
        {patients.map((p) => (
          <li key={p.planId} className="row">
            <span>
              <strong>{p.patient.name}</strong>
              <br />
              <span className="muted small">{p.condition}</span>
            </span>
            <span>
              Adherence: {p.adherencePercent === null ? 'n/a' : `${p.adherencePercent}%`}{' '}
              <span className={`badge ${p.hasCritical ? 'bad' : p.openAlerts > 0 ? 'warn' : 'ok'}`}>
                {p.openAlerts} open alert{p.openAlerts === 1 ? '' : 's'}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <h2>Open alerts</h2>
      {!loading && alerts.length === 0 && <p className="muted">No open alerts.</p>}
      <ul className="list">
        {alerts.map((a) => (
          <li key={a._id} className="row">
            <span>
              <span className={`badge ${a.severity === 'critical' ? 'bad' : 'warn'}`}>{a.severity}</span>{' '}
              <strong>{a.patientId?.name}</strong>:{' '}
              {a.kind === 'vital' ? 'out-of-range reading' : 'missed doses'}
              <br />
              <span className="muted small">{new Date(a.createdAt).toLocaleString()}</span>
            </span>
            <span>
              <button className="secondary" onClick={() => updateAlert(a._id, 'acknowledged')}>
                Acknowledge
              </button>{' '}
              <button onClick={() => updateAlert(a._id, 'resolved')}>Resolve</button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}