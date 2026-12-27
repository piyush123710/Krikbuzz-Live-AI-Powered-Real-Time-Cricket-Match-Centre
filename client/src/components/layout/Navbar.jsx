import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../../services/api.js';
import { authFailed, clearAuthError, signedIn, signedOut } from '../../features/auth/authSlice.js';
import Button from '../common/Button.jsx';
import Modal from '../common/Modal.jsx';

export default function Navbar() {
  const dispatch = useDispatch();
  const { user, error } = useSelector((state) => state.auth);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submitAuth(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    dispatch(clearAuthError());
    try {
      const credentials = Object.fromEntries(form.entries());
      const response = dialog === 'signup' ? await api.signup(credentials) : await api.login(credentials);
      dispatch(signedIn(response));
      setDialog(null);
    } catch (authError) {
      dispatch(authFailed(authError.message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Krikbuzz Live home">
          <span className="brand-mark">K</span>
          <span>KRIKBUZZ<span className="brand-live"> LIVE</span></span>
        </a>
        <nav className="desktop-nav" aria-label="Main navigation">
          <a className="active" href="#match">Match centre</a>
          <a href="#predictions">Predictions</a>
          <a href="#fans">Fan zone</a>
        </nav>
        <div className="header-account">
          <span className="header-live"><i /> LIVE NOW</span>
          {user ? (
            <div className="profile-control">
              <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
              <span className="profile-name">{user.name}</span>
              {user.role === 'admin' && <span className="role-pill">ADMIN</span>}
              <button className="text-button" onClick={() => dispatch(signedOut())}>Sign out</button>
            </div>
          ) : (
            <Button variant="quiet" onClick={() => { dispatch(clearAuthError()); setDialog('login'); }}>Sign in <span aria-hidden="true">↗</span></Button>
          )}
        </div>
      </header>
      {dialog && (
        <Modal title={dialog === 'signup' ? 'Join the live crowd' : 'Welcome back'} onClose={() => setDialog(null)}>
          <p className="modal-copy">Your seat for every ball, every call, every celebration.</p>
          <form className="auth-form" onSubmit={submitAuth}>
            {dialog === 'signup' && (
              <label>Your name<input name="name" autoComplete="name" maxLength="80" required placeholder="e.g. Aarav Sharma" /></label>
            )}
            <label>Email address<input name="email" type="email" autoComplete="email" required placeholder="you@example.com" /></label>
            <label>Password<input name="password" type="password" autoComplete={dialog === 'signup' ? 'new-password' : 'current-password'} minLength="8" maxLength="128" required placeholder="At least 8 characters" /></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <Button type="submit" disabled={busy}>{busy ? 'One moment…' : dialog === 'signup' ? 'Create your account' : 'Sign in to Krikbuzz'}</Button>
          </form>
          <p className="switch-auth">
            {dialog === 'signup' ? 'Already part of the crowd?' : 'New to the match?'}{' '}
            <button className="text-button" onClick={() => { dispatch(clearAuthError()); setDialog(dialog === 'signup' ? 'login' : 'signup'); }}>
              {dialog === 'signup' ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        </Modal>
      )}
    </>
  );
}
