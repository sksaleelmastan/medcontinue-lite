import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../AuthContext';
import api, { errorMessage } from '../api';

const VITAL_LABELS = {
  spo2: 'SpO2 (%)',
  bp_systolic: 'BP systolic (mmHg)',
  bp_diastolic: 'BP diastolic (mmHg)',
  glucose: 'Glucose (mg/dL)',
  temperature: 'Temperature (°C)',
};

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function PatientHome() {
  const { user, logout } = useAuth();
  const [today, setToday] = useState(null);
  const [vitals, setVitals] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [vitalType, setVitalType] = useState('spo2');
  const [vitalValue, setVitalValue] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  const load = useCallback(async () => {
    try {
      const [t, v] = await Promise.all([api.get('/patient/today'), api.get('/patient/vitals')]);
      setToday(t.data);
      setVitals(v.data.readings);
      setError('');
    } catch (err) {
      if (err.response?.data?.error?.code === 'NO_ACTIVE_PLAN') {
        setError('You have no care plan yet. Your doctor will create one for you.');
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function markTaken(slot) {
    setMessage('');
    try {
      await api.post('/patient/doses', {
        medicationId: slot.medicationId,
        scheduledAt: slot.scheduledAt,
      });
      await load();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  async function submitVital(e) {
    e.preventDefault();
    setMessage('');
    try {
      const res = await api.post('/patient/vitals', { type: vitalType, value: Number(vitalValue) });
      setVitalValue('');
      setMessage(
        res.data.reading.flag === 'normal'
          ? 'Saved. This reading is within your doctor\'s limits.'
          : `Saved. This reading is ${res.data.reading.flag}. Your doctor has been alerted.`
      );
      await load();
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  async function createInvite() {
    try {
      const res = await api.post('/patient/caregiver-invites');
      setInviteCode(res.data.invite.inviteCode);
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  return (
    <div className="card">
      <div className="row">
        <h1>Hello, {user?.name}</h1>
        <button className="secondary" onClick={logout}>Sign out</button>
      </div>

      {loading && <p className="muted">Loading...</p>}
      {error && <p className="error">{error}</p>}
      {message && <p className="notice">{message}</p>}

      {today && (
        <>
          <h2>Today, {today.date}</h2>
          <p className="muted">
            Adherence (doses past their time): {today.adherencePercent === null ? 'no data yet' : `${today.adherencePercent}%`}
          </p>
          {today.slots.length === 0 && <p className="muted">No doses scheduled today.</p>}
          <ul className="list">
            {today.slots.map((s) => (
              <li key={`${s.medicationId}-${s.scheduledAt}`} className="row">
                <span>
                  <strong>{formatTime(s.scheduledAt)}</strong> {s.medicationName} ({s.dosage})
                </span>
                {s.status === 'taken' && <span className="badge ok">Taken</span>}
                {s.status === 'missed' && (
                  <span>
                    <span className="badge bad">Missed</span>{' '}
                    <button onClick={() => markTaken(s)}>Mark taken</button>
                  </span>
                )}
                {s.status === 'pending' && <button onClick={() => markTaken(s)}>Mark taken</button>}
              </li>
            ))}
          </ul>

          <h2>Log a vital sign</h2>
          <form onSubmit={submitVital} className="inline-form">
            <select value={vitalType} onChange={(e) => setVitalType(e.target.value)}>
              {Object.entries(VITAL_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
            <input
              type="number"
              step="any"
              value={vitalValue}
              onChange={(e) => setVitalValue(e.target.value)}
              placeholder="Value"
              required
            />
            <button>Save</button>
          </form>

          <h2>Recent readings</h2>
          {vitals.length === 0 && <p className="muted">No readings yet.</p>}
          <ul className="list">
            {vitals.slice(0, 8).map((r) => (
              <li key={r._id} className="row">
                <span>{VITAL_LABELS[r.type]}: <strong>{r.value}</strong></span>
                <span className={`badge ${r.flag === 'normal' ? 'ok' : r.flag === 'warning' ? 'warn' : 'bad'}`}>
                  {r.flag}
                </span>
              </li>
            ))}
          </ul>

          <h2>Family access</h2>
          <p className="muted">Give a family member read-only access to your summary.</p>
          <button className="secondary" onClick={createInvite}>Create invite code</button>
          {inviteCode && (
            <p className="notice">Share this code with your caregiver: <strong>{inviteCode}</strong></p>
          )}
        </>
      )}
    </div>
  );
}