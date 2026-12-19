import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api, { errorMessage } from '../api';

const today = new Date().toISOString().slice(0, 10);

export default function NewPlan() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    patientEmail: '',
    condition: '',
    startDate: today,
    medName: '',
    medDosage: '',
    medTimes: '08:00, 20:00',
    medDays: 30,
    ruleType: 'spo2',
    min: 94,
    max: 100,
    criticalMin: 90,
    criticalMax: 100,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.post('/plans', {
        patientEmail: form.patientEmail,
        condition: form.condition,
        startDate: form.startDate,
        medications: [
          {
            name: form.medName,
            dosage: form.medDosage,
            times: form.medTimes.split(',').map((t) => t.trim()).filter(Boolean),
            durationDays: Number(form.medDays),
          },
        ],
        vitalRules: [
          {
            type: form.ruleType,
            min: Number(form.min),
            max: Number(form.max),
            criticalMin: Number(form.criticalMin),
            criticalMax: Number(form.criticalMax),
          },
        ],
      });
      navigate('/doctor');
    } catch (err) {
      const details = err.response?.data?.error?.details;
      setError(details ? details.map((d) => `${d.field}: ${d.message}`).join('. ') : errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <div className="row">
        <h1>New care plan</h1>
        <Link to="/doctor">Back</Link>
      </div>
      <p className="muted small">
        The patient must already be registered. Limits are set by you; this app gives no medical advice.
      </p>
      <form onSubmit={onSubmit}>
        <label>
          Patient email
          <input type="email" value={form.patientEmail} onChange={set('patientEmail')} required />
        </label>
        <label>
          Condition
          <input value={form.condition} onChange={set('condition')} required />
        </label>
        <label>
          Start date
          <input type="date" value={form.startDate} onChange={set('startDate')} required />
        </label>

        <h2>Medicine</h2>
        <label>
          Name
          <input value={form.medName} onChange={set('medName')} required />
        </label>
        <label>
          Dosage
          <input value={form.medDosage} onChange={set('medDosage')} required />
        </label>
        <label>
          Dose times (24h, comma separated)
          <input value={form.medTimes} onChange={set('medTimes')} required />
        </label>
        <label>
          Duration (days)
          <input type="number" min="1" max="365" value={form.medDays} onChange={set('medDays')} required />
        </label>

        <h2>Vital limit</h2>
        <label>
          Vital
          <select value={form.ruleType} onChange={set('ruleType')}>
            <option value="spo2">SpO2</option>
            <option value="bp_systolic">BP systolic</option>
            <option value="bp_diastolic">BP diastolic</option>
            <option value="glucose">Glucose</option>
            <option value="temperature">Temperature</option>
          </select>
        </label>
        <div className="inline-form">
          <label>Critical min<input type="number" step="any" value={form.criticalMin} onChange={set('criticalMin')} required /></label>
          <label>Min<input type="number" step="any" value={form.min} onChange={set('min')} required /></label>
          <label>Max<input type="number" step="any" value={form.max} onChange={set('max')} required /></label>
          <label>Critical max<input type="number" step="any" value={form.criticalMax} onChange={set('criticalMax')} required /></label>
        </div>

        {error && <p className="error">{error}</p>}
        <button disabled={busy}>{busy ? 'Saving...' : 'Create plan'}</button>
      </form>
    </div>
  );
}