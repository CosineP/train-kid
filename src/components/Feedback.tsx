import React, { useState } from 'react';
import Expandable from './Expandable';

const Feedback: React.FC = () => {
  const [text, setText] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || status === 'submitting') return;

    setStatus('submitting');
    setErrorMessage('');

    try {
      const res = await fetch(import.meta.env.VITE_FEEDBACK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          feedback: text.trim(),
          version: import.meta.env.VITE_APP_VERSION,
          firstUse: localStorage.getItem('first-use') ?? 'impossible',
          token: localStorage.getItem('token') ?? 'impossible',
        }),
      });
      if (!res.ok) throw new Error(`Failed to send (${res.status})`);
      setStatus('success');
      setText('');
    } catch (err) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Something went wrong');
    }
  };

  return (
    <Expandable name="Feedback">
      <form onSubmit={handleSubmit} className="set-in">
        <textarea
          value={text}
          onChange={e => setText(e.target.value)}
          disabled={status === 'submitting'}
          style={{ width: 'calc(100% - 40px)', height: '8em', display: 'block', margin: '0.5em 0' }}
        />
        <button type="submit" disabled={status === 'submitting' || !text.trim()}>
          {status === 'submitting' ? 'Sending…' : 'Submit'}
        </button>
        {status === 'success' && <p>Thanks for your feedback!</p>}
        {status === 'error' && <p>{errorMessage}</p>}
      </form>
    </Expandable>
  );
};

export default Feedback;
