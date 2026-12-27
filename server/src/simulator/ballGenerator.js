const BATTERS = ['Rohit Sharma', 'Shubman Gill', 'Virat Kohli', 'Suryakumar Yadav', 'Hardik Pandya', 'Ravindra Jadeja', 'Rishabh Pant', 'Axar Patel', 'Kuldeep Yadav', 'Jasprit Bumrah', 'Arshdeep Singh'];
const BOWLERS = ['Pat Cummins', 'Mitchell Starc', 'Josh Hazlewood', 'Adam Zampa', 'Glenn Maxwell'];

export function generateDelivery(match) {
  const roll = Math.random() * 100;
  let batsmanRuns = 0;
  let extras = null;
  let wicket = false;
  let legal = true;
  if (roll < 4) wicket = true;
  else if (roll < 13) batsmanRuns = 6;
  else if (roll < 32) batsmanRuns = 4;
  else if (roll < 62) batsmanRuns = 1;
  else if (roll < 77) batsmanRuns = 2;
  else if (roll < 80) batsmanRuns = 3;
  else if (roll < 85) {
    extras = 'wide';
    legal = false;
  } else if (roll < 87) {
    extras = 'no-ball';
    legal = false;
  }
  const extraRuns = extras ? 1 : 0;
  const runs = batsmanRuns + extraRuns;
  const over = Math.floor(match.legalBalls / 6);
  const ball = (match.legalBalls % 6) + 1;
  return {
    matchId: match.matchId,
    cycleId: match.cycleId,
    innings: match.innings,
    over,
    ball,
    runs,
    batsmanRuns,
    batterBallFaced: extras !== 'wide',
    batsman: match.striker,
    bowler: BOWLERS[over % BOWLERS.length],
    extras,
    legal,
    wicket,
    commentary: ''
  };
}

export function nextBatter(match) {
  return BATTERS[match.nextBatterIndex % BATTERS.length];
}
