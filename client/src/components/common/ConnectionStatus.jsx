const labels = {
  live: 'Live connection',
  connecting: 'Connecting',
  reconnecting: 'Reconnecting'
};

export default function ConnectionStatus({ status, offline }) {
  const text = offline ? 'Offline · score saved' : labels[status] || 'Connecting';
  return (
    <span className={`connection-status ${offline ? 'is-offline' : `is-${status}`}`} aria-live="polite">
      <span className="status-dot" aria-hidden="true" />
      {text}
    </span>
  );
}
