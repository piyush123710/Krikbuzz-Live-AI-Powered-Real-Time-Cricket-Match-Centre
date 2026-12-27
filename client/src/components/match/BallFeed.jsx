import { useSelector } from 'react-redux';

function ballLabel(ball) {
  const overs = Math.floor((ball.legalBalls || 0) / 6);
  const legalNumber = (ball.legalBalls || 0) % 6;
  const deliveryNumber = ball.legal ? legalNumber : Math.max(1, legalNumber);
  return `${ball.over}.${ball.ball || deliveryNumber}`;
}

export default function BallFeed() {
  const { balls, commentary, loading } = useSelector((state) => state.match);
  const feed = [...balls].reverse().slice(0, 12);
  return (
    <section className="card panel-card feed-panel" aria-labelledby="feed-title">
      <div className="panel-heading">
        <div><span className="eyebrow">EVERY BALL, AS IT HAPPENS</span><h2 id="feed-title">Live commentary</h2></div>
        <span className="feed-count">{balls.length ? `${balls.length} DELIVERIES` : 'BALL BY BALL'}</span>
      </div>
      {loading && !balls.length ? <div className="skeleton-lines" aria-label="Loading commentary"><i /><i /><i /></div> :
        feed.length ? (
          <ol className="commentary-list" aria-live="polite">
            {feed.map((ball) => {
              const line = commentary[ball.seq] || ball.commentary;
              return (
                <li key={ball.seq} className={`commentary-item ${ball.wicket ? 'commentary-wicket' : ''}`}>
                  <span className="commentary-over">{ballLabel(ball)}</span>
                  <span className={`delivery-marker ${ball.wicket ? 'marker-wicket' : ball.runs === 4 || ball.runs === 6 ? 'marker-boundary' : ''}`}>
                    {ball.wicket ? 'W' : ball.runs === 0 ? '·' : ball.runs}
                  </span>
                  <div className="commentary-copy">
                    <p>{line || `${ball.batsman} faces ${ball.bowler}.`}</p>
                    <span>{ball.extras ? `${ball.extras} · ` : ''}{ball.wicket ? 'WICKET' : ball.runs === 6 ? 'SIX' : ball.runs === 4 ? 'FOUR' : 'DELIVERY'}</span>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="empty-panel"><span className="empty-icon">◌</span><strong>The first ball is moments away</strong><p>Live commentary will appear here, one delivery at a time.</p></div>
        )}
      <div className="feed-footnote"><span>✳</span> Commentary is generated from each delivery</div>
    </section>
  );
}
