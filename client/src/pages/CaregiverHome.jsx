import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../AuthContext';
import api, { errorMessage } from '../api';

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function CaregiverHome() {
  const { user, logout } = useAuth();
  const [patients, setPatients] = useState([]);
  const [summaries, setSummaries] = useState({});
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/caregiver/patients');
      setPatients(res.data.patients);
      const entries = await Promise.all(
        res.data.patients.map(async (p) => [p._id, (await api.get(`/caregiver/patients/${p._id}/summary`)).data])
      );
      setSummaries(Object.fromEntries(entries));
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

  async function accept(e) {
    e.preventDefault();
    setError('');
    try {
      await api.post('/caregiver/accept', { inviteCode: code });
      setCode('');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="card">
      <div className="row">
        <h1>Hello, {user?.name}</h1>
        <button className="secondary" onClick={logout}>Sign out</button>
      </div>
      <p className="muted">You have read-only access to the patients who invited you.</p>

      {error && <p className="error">{error}</p>}

      <h2>Link a patient</h2>
      <form onSubmit={accept} className="inline-form">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Invite code from the patient"
          required
        />
        <button>Link</button>
      </form>

      {loading && <p className="muted">Loading...</p>}
      {!loading && patients.length === 0 && <p className="muted">No linked patients yet.</p>}

      {patients.map((p) => {
        const s = summaries[p._id];
        if (!s) return null;
        return (
          <div key={p._id}>
            <h2>{p.name}{s.plan ? `, ${s.plan.condition}` : ''}</h2>
            <p>
              Adherence: <strong>{s.adherencePercent === null ? 'no data yet' : `${s.adherencePercent}%`}</strong>{' '}
              <span className={`badge ${s.openAlerts > 0 ? 'warn' : 'ok'}`}>
                {s.openAlerts} open alert{s.openAlerts === 1 ? '' : 's'}
              </span>
            </p>
            <ul className="list">
              {s.todaySlots.map((d) => (
                <li key={`${d.medicationName}-${d.scheduledAt}`} className="row">
                  <span><strong>{formatTime(d.scheduledAt)}</strong> {d.medicationName} ({d.dosage})</span>
                  <span className={`badge ${d.status === 'taken' ? 'ok' : d.status === 'missed' ? 'bad' : 'warn'}`}>
                    {d.status}
                  </span>
                </li>
              ))}
              {s.latestVitals.map((r) => (
                <li key={r._id} className="row">
                  <span>{r.type.replace('_', ' ')}: <strong>{r.value}</strong></span>
                  <span className={`badge ${r.flag === 'normal' ? 'ok' : r.flag === 'warning' ? 'warn' : 'bad'}`}>
                    {r.flag}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}