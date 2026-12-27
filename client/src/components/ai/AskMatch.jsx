import { useState } from 'react';
import { useSelector } from 'react-redux';
import { api } from '../../services/api.js';
import Button from '../common/Button.jsx';

const suggestions = ['Who is the top scorer?', 'What is the current score?', 'What happened on the last ball?'];

export default function AskMatch({ match }) {
  const user = useSelector((state) => state.auth.user);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  async function ask(questionText = question) {
    const trimmed = questionText.trim();
    if (!trimmed || !user) return;
    setQuestion(trimmed);
    setBusy(true);
    setError('');
    setAnswer('');
    try {
      const result = await api.ask(match.id, trimmed);
      setAnswer(result.answer);
    } catch (askError) {
      setError(askError.message);
    } finally {
      setBusy(false);
    }
  }

  function startVoice() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setError('Voice input is not supported by this browser. Try Chrome or type your question.');
      return;
    }
    const recognition = new Recognition();
    recognition.lang = import.meta.env.VITE_VOICE_LANGUAGE || 'en-IN';
    recognition.interimResults = false;
    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => { setListening(false); setError('Could not hear that clearly. Please try again.'); };
    recognition.onresult = (event) => {
      const spoken = event.results[0][0].transcript;
      setQuestion(spoken);
      void ask(spoken);
    };
    recognition.start();
  }

  function readAnswer() {
    if (!answer || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(answer);
    utterance.lang = 'en-IN';
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  return (
    <section className="card panel-card ask-panel" id="ask" aria-labelledby="ask-title">
      <div className="panel-heading">
        <div><span className="eyebrow">YOUR MATCH, WITH CONTEXT</span><h2 id="ask-title">Ask the match</h2></div>
        <span className="ai-spark">✳</span>
      </div>
      <p className="panel-intro">A little closer to the action. Ask anything about what's happening out there.</p>
      <form className="ask-form" onSubmit={(event) => { event.preventDefault(); void ask(); }}>
        <label className="sr-only" htmlFor="match-question">Ask a question about this match</label>
        <input id="match-question" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={300} placeholder="Who is setting the pace?" disabled={!user || busy} />
        <Button type="submit" disabled={!user || !question.trim() || busy} className="ask-submit">{busy ? 'Thinking…' : 'Ask'} <span aria-hidden="true">↗</span></Button>
      </form>
      <div className="voice-and-hint">
        <button type="button" className={`voice-button ${listening ? 'voice-active' : ''}`} onClick={startVoice} disabled={!user || listening} aria-label="Ask by voice"><span aria-hidden="true">◖</span> {listening ? 'Listening…' : 'Ask by voice'}</button>
        <span>Answers stay grounded in match data</span>
      </div>
      {!user && <p className="inline-hint">Sign in to ask a question.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {answer && (
        <div className="ai-answer" aria-live="polite">
          <span className="answer-spark" aria-hidden="true">✳</span>
          <div><span className="eyebrow">FROM THE LIVE SCORECARD</span><p>{answer}</p></div>
          {('speechSynthesis' in window) && <button className="icon-button speak-answer" onClick={readAnswer} aria-label={speaking ? 'Speaking answer' : 'Read answer aloud'}>{speaking ? '◼' : '◖'}</button>}
        </div>
      )}
      {!answer && !busy && <div className="suggested-questions">{suggestions.map((item) => (
        <button type="button" key={item} onClick={() => void ask(item)} disabled={!user}>{item}<span aria-hidden="true">↗</span></button>
      ))}</div>}
    </section>
  );
}
