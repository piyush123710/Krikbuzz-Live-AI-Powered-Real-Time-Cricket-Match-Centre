const teamCode = (name = '') => ({ India: 'IND', Australia: 'AUS' })[name] || name.slice(0, 3).toUpperCase();

export default function Scoreboard({ match }) {
  if (!match) return null;
  const battingTeam = match.teams?.[(match.innings || 1) - 1] || 'India';
  const bowlingTeam = match.teams?.[match.innings === 2 ? 0 : 1] || 'Australia';
  const letters = teamCode(battingTeam).split('');
  return (
    <section className="scoreboard card" aria-label="Live score">
      <div className="scoreboard-topline">
        <div className="series-label"><span className="series-icon">✳</span> KRIKBUZZ LIVE · T20 INTERNATIONAL</div>
        <span className="match-number">MATCH 01 <span>·</span> INNINGS {match.innings || 1}</span>
      </div>
      <div className="scoreboard-main">
        <div className="batting-side">
          <div className={`team-crest crest-${teamCode(battingTeam).toLowerCase()}`} aria-hidden="true">
            {letters.map((letter, index) => <span key={`${letter}-${index}`}>{letter}</span>)}
          </div>
          <div className="batting-score">
            <div className="team-name">{battingTeam.toUpperCase()} <span>batting</span></div>
            <div className="scoreline" aria-label={`${match.score} runs for ${match.wickets} wickets`}>
              {match.score}<span className="score-divider">/</span>{match.wickets}
            </div>
            <div className="overs-line">({match.overs || '0.0'} ov) <span className="vertical-divider" /> CRR <strong>{match.runRate || '0.00'}</strong></div>
          </div>
        </div>
        <div className="scoreboard-vs" aria-label="versus">VS</div>
        <div className="opposition-side">
          <div className={`team-crest opposition-crest crest-${teamCode(bowlingTeam).toLowerCase()}`} aria-hidden="true">
            {teamCode(bowlingTeam)}
          </div>
          <div>
            <div className="team-name">{bowlingTeam.toUpperCase()}</div>
            {match.innings === 2 ? <div className="target-line">TARGET <strong>{match.target || '—'}</strong></div> : <div className="target-line">READY TO CHASE</div>}
          </div>
        </div>
      </div>
      <div className="scoreboard-footer">
        <div className="players-at-crease">
          <span className="crease-label">AT THE CREASE</span>
          <strong>{match.striker || '—'} <span>*</span></strong>
          <span className="crease-separator">·</span>
          <span>{match.nonStriker || '—'}</span>
        </div>
        <div className="recent-over">
          <span className="crease-label">LAST BALLS</span>
          <div className="recent-balls" aria-label={`Recent balls: ${(match.recentBalls || []).join(', ') || 'none yet'}`}>
            {(match.recentBalls || []).length
              ? match.recentBalls.slice(-6).map((ball, index) => (
                <span key={`${index}-${ball}`} className={`ball-chip ${ball === 'W' ? 'ball-wicket' : ball === '4' || ball === '6' ? 'ball-boundary' : ''}`}>{ball}</span>
              ))
              : <span className="first-ball">FIRST BALL AWAITS</span>}
          </div>
        </div>
      </div>
    </section>
  );
}
