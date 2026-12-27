import { useSelector } from 'react-redux';

const rankStyles = ['rank-gold', 'rank-silver', 'rank-bronze'];

export default function Leaderboard() {
  const rows = useSelector((state) => state.match.leaderboard);
  return (
    <section className="card panel-card leaderboard-panel" aria-labelledby="leaderboard-title">
      <div className="panel-heading">
        <div><span className="eyebrow">PREDICT. PLAY. REPEAT.</span><h2 id="leaderboard-title">Fan leaderboard</h2></div>
        <span className="leaderboard-icon" aria-hidden="true">↗</span>
      </div>
      {rows.length ? (
        <ol className="leaderboard-list">
          {rows.slice(0, 5).map((row, index) => (
            <li key={row._id} className="leaderboard-row">
              <span className={`leaderboard-rank ${rankStyles[index] || ''}`}>{String(index + 1).padStart(2, '0')}</span>
              <span className="leaderboard-avatar">{row.name?.slice(0, 1).toUpperCase()}</span>
              <span className="leaderboard-name">{row.name}<small>{row.correctPredictions || 0} perfect calls</small></span>
              <strong className="leaderboard-points">{row.points}<small>PTS</small></strong>
            </li>
          ))}
        </ol>
      ) : (
        <div className="leaderboard-empty"><span>✳</span><p>The board is wide open.</p><small>Make the first prediction to claim the top spot.</small></div>
      )}
      <div className="leaderboard-footer"><span className="live-pulse" /> UPDATING LIVE <span>·</span> SAME MATCH, SAME BRAGGING RIGHTS</div>
    </section>
  );
}
