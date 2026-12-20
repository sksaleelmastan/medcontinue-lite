import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { errorMessage } from '../api';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'patient' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await register(form);
      navigate(user.role === 'doctor' ? '/doctor' : user.role === 'caregiver' ? '/caregiver' : '/patient');
    } catch (err) {
      const details = err.response?.data?.error?.details;
      setError(details ? details.map((d) => d.message).join('. ') : errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card narrow">
      <h1>Create account</h1>
      <form onSubmit={onSubmit}>
        <label>
          Name
          <input value={form.name} onChange={set('name')} required />
        </label>
        <label>
          Email
          <input type="email" value={form.email} onChange={set('email')} required />
        </label>
        <label>
          Password (8 to 72 characters)
          <input type="password" value={form.password} onChange={set('password')} required />
        </label>
        <label>
          I am a
          <select value={form.role} onChange={set('role')}>
            <option value="patient">Patient</option>
            <option value="doctor">Doctor</option>
            <option value="caregiver">Caregiver (family member)</option>
          </select>
        </label>
        {error && <p className="error">{error}</p>}
        <button disabled={busy}>{busy ? 'Creating...' : 'Register'}</button>
      </form>
      <p className="muted">
        Already registered? <Link to="/login">Sign in</Link>
      </p>
    </div>
  );
}