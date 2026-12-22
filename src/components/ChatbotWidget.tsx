import React, { useState } from 'react';
import { MessageSquare, Send, X, Sparkles, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
}

const API_BASE = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000';

export const ChatbotWidget: React.FC = () => {
  const { business, products, sales, alerts } = useApp();
  const { language } = useI18n();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      text: 'Hi! Ask me anything about your stock, expiring items, sales, or restock needs.',
    },
  ]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setLoading(true);

    try {
      const resp = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          context: {
            shopName: business?.shopName || 'Vendora Store',
            businessType: business?.businessType || 'retail',
            language,
            products: products.slice(0, 50),
            sales: sales.slice(0, 30),
            alerts: alerts.slice(0, 20),
          },
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { reply: string };
        setMessages((prev) => [...prev, { role: 'assistant', text: data.reply }]);
        setLoading(false);
        return;
      }
    } catch {
      // Fallback to local context-aware response if backend is not running
    }

    const low = products.filter((p) => p.quantity <= p.minimumStock);
    const totalRev = sales.reduce((s, x) => s + x.total, 0);
    const fallback = `${business?.shopName || 'Store'}: ${products.length} items, ${low.length} low/out of stock, ${alerts.length} alerts, ${sales.length} sales (₹${totalRev.toLocaleString('en-IN')}).`;
    setMessages((prev) => [...prev, { role: 'assistant', text: fallback }]);
    setLoading(false);
  };

  return (
    <>
      {open && (
        <div className="fixed bottom-20 right-5 z-50 w-80 sm:w-96 rounded-2xl border border-slate-border dark:border-white/15 bg-white dark:bg-forest shadow-modal flex flex-col overflow-hidden">
          <div className="flex items-center justify-between bg-forest dark:bg-forest-dark px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-mint" />
              <span className="text-sm font-bold">Vendora AI Assistant</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-white/70 hover:text-white"
              aria-label="Close assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto p-3 space-y-2.5 bg-ivory/60 dark:bg-forest-dark/40">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'ml-8 bg-emerald-brand text-white'
                    : 'mr-6 bg-white dark:bg-forest-light border border-slate-border dark:border-white/10 text-forest dark:text-white'
                }`}
              >
                {m.text}
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-light px-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Thinking...
              </div>
            )}
          </div>

          <form
            onSubmit={sendMessage}
            className="flex items-center gap-2 border-t border-slate-border dark:border-white/10 p-2.5 bg-white dark:bg-forest"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about stock, expiry, sales..."
              className="v-input py-1.5 text-xs flex-1 dark:bg-forest-light dark:text-white dark:border-white/15"
            />
            <button type="submit" disabled={loading} className="v-btn-primary p-2">
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-brand text-white shadow-modal hover:bg-emerald-hover transition-colors"
        aria-label="Open Vendora AI Assistant"
        title="Vendora AI Assistant"
      >
        <MessageSquare className="h-5 w-5" />
      </button>
    </>
  );
};
