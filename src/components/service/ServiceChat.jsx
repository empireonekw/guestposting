'use client';

import { useEffect, useRef, useState } from 'react';
import { Send, MessageSquare } from 'lucide-react';
import BRAND from '@/data/brand';
import Button from '@/components/ui/Button';
import { FileLink, FilePicker } from '@/components/order/OrderFiles';

// Messages between the buyer and our team on a package or service order.

const timeOf = (d) => (d ? new Date(d).toLocaleString('en-US', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');

const ServiceChat = ({ order, onSend, busy }) => {
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const box = useRef(null);
  const count = order.messages.length;

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [count]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() && !file) return;
    const err = await onSend({ text: text.trim() || undefined, fileId: file?.fileId });
    if (err) { setError(err.message); return; }
    setText('');
    setFile(null);
    setError('');
  };

  return (
    <section className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
      <div className="flex items-center gap-2 border-b border-line px-5 py-3.5">
        <MessageSquare size={16} className="text-brand-600" />
        <h2 className="text-[15px] font-semibold text-ink">{order.viewer.isBuyer ? 'Ask our team' : 'Chat with the buyer'}</h2>
        {!order.viewer.isBuyer && <span className="ml-auto text-right text-[12px] text-ink-faint">as {BRAND.supportName}</span>}
      </div>
      <div ref={box} className="max-h-[380px] min-h-32 space-y-3 overflow-y-auto bg-canvas/50 px-4 py-4">
        {count === 0 ? (
          <p className="py-6 text-center text-[13px] text-ink-faint">No messages yet. Questions about the order go here.</p>
        ) : order.messages.map((m) => {
          // Our team's messages sit on one side for the team, the buyer's on the other.
          const right = order.viewer.isBuyer ? !m.fromTeam : m.fromTeam;
          return (
            <div key={m._id} className={`flex ${right ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[14px] ${right ? 'bg-brand-600 text-on-brand' : 'border border-line bg-surface text-ink'}`}>
                {(!right || (!m.mine && m.name)) && <p className={`mb-0.5 text-[11px] font-semibold ${right ? 'text-white/70' : 'text-ink-faint'}`}>{m.fromTeam && order.viewer.isBuyer ? BRAND.supportName : m.name}</p>}
                {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                {m.file?.fileId && <FileLink file={m.file} className="mt-2" />}
                <p className={`mt-1 text-[10px] ${right ? 'text-white/70' : 'text-ink-faint'}`}>{timeOf(m.at)}</p>
              </div>
            </div>
          );
        })}
      </div>
      <form onSubmit={send} className="space-y-2 border-t border-line p-3">
        <label className="sr-only" htmlFor="so-chat">Message</label>
        <textarea id="so-chat" value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={5000} placeholder="Write a message…" className="w-full resize-none rounded-lg border border-line px-3 py-2 text-[14px] outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10" />
        {error && <p className="text-[12px] font-medium text-danger">{error}</p>}
        <div className="flex items-center justify-between gap-2">
          <FilePicker orderId={order._id} base="service-orders" kind="chat" value={file} onChange={setFile} compact />
          <Button type="submit" size="sm" loading={busy} disabled={!text.trim() && !file}><Send size={14} /> Send</Button>
        </div>
      </form>
    </section>
  );
};

export default ServiceChat;
