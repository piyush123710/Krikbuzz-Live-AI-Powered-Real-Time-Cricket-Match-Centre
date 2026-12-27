import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../../services/api.js';
import { addChatMessage, setChatHistory } from '../../features/match/matchSlice.js';
import Button from '../common/Button.jsx';

export default function ChatPanel({ match }) {
  const dispatch = useDispatch();
  const { chat, connection } = useSelector((state) => state.match);
  const user = useSelector((state) => state.auth.user);
  const [text, setText] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);

  useEffect(() => {
    let active = true;
    api.chat(match.id)
      .then((data) => { if (active) dispatch(setChatHistory(data.messages)); })
      .catch((error) => { if (active) setNotice(error.message); });
    return () => { active = false; };
  }, [dispatch, match.id]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [chat.length]);

  async function submit(event) {
    event.preventDefault();
    if (!text.trim() || !user) return;
    setBusy(true);
    setNotice('');
    try {
      const message = await api.sendChat(match.id, text.trim());
      dispatch(addChatMessage(message));
      setText('');
    } catch (error) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card panel-card chat-panel" id="fans" aria-labelledby="chat-title">
      <div className="panel-heading">
        <div><span className="eyebrow">THE CROWD IS IN</span><h2 id="chat-title">Fan chat</h2></div>
        <span className="chat-live"><i /> LIVE</span>
      </div>
      <div className="chat-messages" ref={listRef} aria-live="polite" aria-label="Match chat">
        {chat.length ? chat.map((message) => (
          <article key={message._id} className={`chat-message ${message.userId === user?._id ? 'chat-own' : ''}`}>
            <span className="chat-avatar" aria-hidden="true">{message.userName?.slice(0, 1).toUpperCase()}</span>
            <div><div className="chat-message-meta"><strong>{message.userName}</strong><time>{new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></div><p>{message.text}</p></div>
          </article>
        )) : <div className="chat-empty"><span>◉</span><p>Every great crowd starts with one voice.</p><small>Say hello to fans watching around the world.</small></div>}
      </div>
      {notice && <p className="form-error chat-error" role="status">{notice}</p>}
      <form className="chat-compose" onSubmit={submit}>
        <label className="sr-only" htmlFor="chat-message">Write a message to the fans</label>
        <input id="chat-message" value={text} maxLength={500} onChange={(event) => setText(event.target.value)} placeholder={user ? 'Say something to the crowd…' : 'Sign in to join the chat'} disabled={!user || busy || connection !== 'live'} />
        <Button type="submit" disabled={!user || !text.trim() || busy || connection !== 'live'} aria-label="Send chat message">↑</Button>
      </form>
      <div className="chat-footnote">Keep it kind. 5 messages per 10 seconds.</div>
    </section>
  );
}
