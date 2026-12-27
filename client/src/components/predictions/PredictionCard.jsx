import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { api } from '../../services/api.js';
import Button from '../common/Button.jsx';

const buckets = [
  { id: '0-5', name: 'A quiet over', detail: '0 — 5 runs' },
  { id: '6-10', name: 'A steady over', detail: '6 — 10 runs' },
  { id: '11+', name: 'A big over', detail: '11+ runs' }
];

export default function PredictionCard({ match }) {
  const user = useSelector((state) => state.auth.user);
  const connection = useSelector((state) => state.match.connection);
  const [bucket, setBucket] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const over = Math.floor((match?.legalBalls || 0) / 6);
  const isOpen = match?.status === 'live' && match?.legalBalls % 6 === 0 && match?.wickets < 10;
  const storageKey = useMemo(
    () => user && match ? `krikbuzz_prediction_${user._id}_${match.id}_${match.cycleId}_${match.innings}_${over}` : null,
    [user, match, over]
  );

  useEffect(() => {
    setBucket('');
    setNotice(storageKey && localStorage.getItem(storageKey) ? 'Your call is in. Good luck.' : '');
  }, [storageKey]);

  async function submitPrediction(event) {
    event.preventDefault();
    if (!bucket || !user) return;
    setBusy(true);
    setNotice('');
    try {
      await api.prediction(match.id, { innings: match.innings, over, bucket });
      if (storageKey) localStorage.setItem(storageKey, bucket);
      setNotice('Your call is in. Good luck.');
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  const canPredict = isOpen && !notice.startsWith('Your call is in');
  return (
    <section className="card panel-card prediction-panel" id="predictions" aria-labelledby="prediction-title">
      <div className="panel-heading">
        <div><span className="eyebrow">CALL THE NEXT OVER</span><h2 id="prediction-title">Make your prediction</h2></div>
        <span className="prediction-points">+10 PTS</span>
      </div>
      <p className="panel-intro">How many runs will <strong>over {over + 1}</strong> bring? Get it right and climb the board.</p>
      {canPredict ? (
        <form onSubmit={submitPrediction}>
          <fieldset className="prediction-options" disabled={busy || connection !== 'live' || !user}>
            <legend className="sr-only">Choose runs for the next over</legend>
            {buckets.map((item) => (
              <label className={`prediction-option ${bucket === item.id ? 'option-selected' : ''}`} key={item.id}>
                <input type="radio" name="bucket" value={item.id} checked={bucket === item.id} onChange={() => setBucket(item.id)} />
                <span className="option-check" aria-hidden="true">{bucket === item.id ? '✓' : ''}</span>
                <span><strong>{item.detail}</strong><small>{item.name}</small></span>
              </label>
            ))}
          </fieldset>
          {!user && <p className="inline-hint">Sign in to lock in your prediction.</p>}
          <Button type="submit" disabled={!bucket || !user || busy || connection !== 'live'} className="prediction-submit">
            {!user ? 'Sign in to predict' : busy ? 'Locking your call…' : 'Lock my prediction'} <span aria-hidden="true">↗</span>
          </Button>
        </form>
      ) : (
        <div className="prediction-locked"><span className="lock-icon" aria-hidden="true">◷</span><div><strong>{match?.status === 'complete' ? 'Match complete' : 'Predictions are locked'}</strong><p>{match?.status === 'complete' ? 'A new demo match will begin shortly.' : 'Get in before the first ball of the next over.'}</p></div></div>
      )}
      {notice && <p className={`prediction-notice ${notice.startsWith('Your call is in') ? 'notice-success' : 'notice-error'}`} aria-live="polite">{notice}</p>}
      <div className="points-note"><span>✳</span> Right call <strong>+10</strong> <i /> One bucket away <strong>+3</strong></div>
    </section>
  );
}
