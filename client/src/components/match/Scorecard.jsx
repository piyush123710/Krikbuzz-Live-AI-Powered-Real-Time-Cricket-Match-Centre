export default function Scorecard({ match }) {
  const batters = match?.battingScorecard || [];
  const bowlers = match?.bowlingScorecard || [];
  return (
    <section className="card panel-card scorecard-panel" aria-labelledby="scorecard-title">
      <div className="panel-heading"><div><span className="eyebrow">CURRENT INNINGS</span><h2 id="scorecard-title">Scorecard</h2></div></div>
      <h3 className="scorecard-label">BATTING</h3>
      {batters.length ? (
        <div className="table-scroll"><table><thead><tr><th>Batter</th><th>R</th><th>B</th><th>SR</th></tr></thead>
          <tbody>{batters.map((player) => <tr key={player._id}><td>{player._id}</td><td>{player.runs}</td><td>{player.balls}</td><td>{player.balls ? (player.runs * 100 / player.balls).toFixed(1) : '—'}</td></tr>)}</tbody>
        </table></div>
      ) : <p className="muted-copy">The batting card will build as runs are scored.</p>}
      <h3 className="scorecard-label bowling-label">BOWLING</h3>
      {bowlers.length ? (
        <div className="table-scroll"><table><thead><tr><th>Bowler</th><th>O</th><th>R</th><th>W</th></tr></thead>
          <tbody>{bowlers.map((player) => <tr key={player._id}><td>{player._id}</td><td>{player.overs}</td><td>{player.runs}</td><td>{player.wickets}</td></tr>)}</tbody>
        </table></div>
      ) : <p className="muted-copy">Bowling figures will appear here.</p>}
    </section>
  );
}
