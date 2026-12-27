import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../services/api.js';
import { loadFailed, matchLoaded, setChatHistory, setLeaderboard, setOffline } from '../features/match/matchSlice.js';
import { useWebSocket } from '../hooks/useWebSocket.js';
import Navbar from '../components/layout/Navbar.jsx';
import ConnectionStatus from '../components/common/ConnectionStatus.jsx';
import Button from '../components/common/Button.jsx';
import Scoreboard from '../components/match/Scoreboard.jsx';
import BallFeed from '../components/match/BallFeed.jsx';
import Scorecard from '../components/match/Scorecard.jsx';
import PredictionCard from '../components/predictions/PredictionCard.jsx';
import Leaderboard from '../components/leaderboard/Leaderboard.jsx';
import ChatPanel from '../components/chat/ChatPanel.jsx';
import AskMatch from '../components/ai/AskMatch.jsx';
import PushNotifications from '../components/notifications/PushNotifications.jsx';
import InstallPWA from '../components/notifications/InstallPWA.jsx';

const matchId = import.meta.env.VITE_DEMO_MATCH_ID || 'demo';
const tabs = ['Live', 'Scorecard', 'Fan zone', 'Ask'];

export default function MatchCenter() {
  const dispatch = useDispatch();
  const { match, loading, error, connection, offline } = useSelector((state) => state.match);
  const [activeTab, setActiveTab] = useState('Live');
  const [notice, setNotice] = useState('');
  const user = useSelector((state) => state.auth.user);
  useWebSocket(match?.id);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const matches = await api.matches();
        if (!active) return;
        const current = matches.find((item) => item.id === matchId) || matches[0];
        if (!current) throw new Error('No live match is available yet.');
        dispatch(matchLoaded(current));
        const [board, messages] = await Promise.allSettled([api.leaderboard(current.id), api.chat(current.id)]);
        if (!active) return;
        if (board.status === 'fulfilled') dispatch(setLeaderboard(board.value.leaderboard));
        if (messages.status === 'fulfilled') dispatch(setChatHistory(messages.value.messages));
      } catch (loadError) {
        if (active) dispatch(loadFailed(loadError.message));
      }
    }
    void load();
    const updateOnline = () => dispatch(setOffline(!navigator.onLine));
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      active = false;
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, [dispatch]);

  async function simulate() {
    try {
      await api.simulate(match.id);
      setNotice('A delivery has been sent to every connected fan.');
      window.setTimeout(() => setNotice(''), 3000);
    } catch (simulateError) {
      setNotice(simulateError.message);
    }
  }

  function navigateTab(tab) {
    setActiveTab(tab);
    const target = { Live: 'live-feed', Scorecard: 'scorecard', 'Fan zone': 'fans', Ask: 'ask' }[tab];
    document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  if (loading && !match) {
    return <div className="page-shell"><Navbar /><main className="page-content"><div className="loading-card"><span className="loading-mark">K</span><p>Getting the ground ready…</p><div className="loading-track"><i /></div></div></main></div>;
  }

  return (
    <div className="page-shell" id="top">
      <Navbar />
      <main className="page-content" id="match">
        <div className="match-kicker">
          <div className="match-title"><span className="eyebrow">THE GAME, AS IT HAPPENS</span><h1>Stay in the <em>moment.</em></h1></div>
          <div className="match-meta">
            <ConnectionStatus status={connection} offline={offline} />
            <span className="meta-divider" />
            <span>DEMO MATCH <strong>·</strong> CYCLE {String(match?.cycleId || 1).padStart(2, '0')}</span>
          </div>
        </div>

        {error && !match && <div className="error-banner" role="alert"><strong>Match centre unavailable</strong><span>{error}</span><small>Start the API and MongoDB, then reload to reconnect.</small></div>}
        {match && <Scoreboard match={match} />}

        <nav className="match-tabs" aria-label="Match sections">
          {tabs.map((tab, index) => <button key={tab} type="button" className={activeTab === tab ? 'tab-active' : ''} aria-current={activeTab === tab ? 'page' : undefined} onClick={() => navigateTab(tab)}><span className="tab-index">0{index + 1}</span>{tab}</button>)}
          <span className="tab-spacer" />
          <InstallPWA />
          <PushNotifications />
        </nav>

        {user?.role === 'admin' && (
          <div className="admin-strip"><span>ADMIN CONTROL</span><p>Manually emit a demo delivery to test fan-out.</p><Button variant="quiet" onClick={simulate}>Simulate one ball ↗</Button></div>
        )}
        {notice && <p className="inline-notice" role="status">{notice}</p>}

        <div className="match-grid">
          <div className="main-column">
            <div id="live-feed"><BallFeed /></div>
            <div id="scorecard"><Scorecard match={match} /></div>
            <div><AskMatch match={match} /></div>
          </div>
          <aside className="side-column" aria-label="Fan features">
            <PredictionCard match={match} />
            <Leaderboard />
            <div><ChatPanel match={match} /></div>
          </aside>
        </div>
        <footer className="site-footer">
          <a className="footer-brand" href="#top"><span className="brand-mark">K</span> KRIKBUZZ LIVE</a>
          <span>BUILT FOR THE BALL THAT CHANGES EVERYTHING.</span>
          <span>THE SCORE IS ALWAYS IN PLAY.</span>
        </footer>
      </main>
    </div>
  );
}
