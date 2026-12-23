import React, { useMemo, useState } from 'react';
import { MessageSquare, Send, X, Sparkles, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';
import { LanguageCode } from '../i18n/translations';
import { computeTopProducts, getTodaySales } from '../utils/intelligence';
import { formatCurrency } from '../utils/format';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
}

const API_BASE = import.meta.env.VITE_BACKEND_URL || '';

const GREETINGS: Record<LanguageCode, (shop: string, owner: string) => string> = {
  en: (shop, owner) =>
    `Hi ${owner}! I'm your assistant for ${shop}. Ask me about your low stock, expiring items, today's sales, or top-selling products.`,
  ta: (shop, owner) =>
    `வணக்கம் ${owner}! ${shop} கடைக்கான உங்கள் உதவியாளர். குறைந்த சரக்கு, காலாவதியாகும் பொருட்கள், இன்றைய விற்பனை அல்லது அதிகம் விற்பனையாகும் பொருட்களைப் பற்றி கேளுங்கள்.`,
  hi: (shop, owner) =>
    `नमस्ते ${owner}! मैं ${shop} के लिए आपका सहायक हूँ। अपने कम स्टॉक, एक्सपायर होने वाले उत्पादों, आज की बिक्री या शीर्ष उत्पादों के बारे में पूछें।`,
  te: (shop, owner) =>
    `నమస్కారం ${owner}! ${shop} కోసం మీ సహాయకుడిని. తక్కువ స్టాక్, గడువు ముగిసే వస్తువులు, నేటి అమ్మకాలు లేదా అత్యధికంగా అమ్ముడయ్యే వాటి గురించి అడగండి.`,
  kn: (shop, owner) =>
    `ನಮಸ್ಕಾರ ${owner}! ${shop} ಗಾಗಿ ನಿಮ್ಮ ಸಹಾಯಕ. ಕಡಿಮೆ ದಾಸ್ತಾನು, ಅವಧಿ ಮುಗಿಯುವ ವಸ್ತುಗಳು, ಇಂದಿನ ಮಾರಾಟ ಅಥವಾ ಹೆಚ್ಚು ಮಾರಾಟವಾಗುವ ಉತ್ಪನ್ನಗಳ ಬಗ್ಗೆ ಕೇಳಿ.`,
  ml: (shop, owner) =>
    `നമസ്കാരം ${owner}! ${shop}-നായുള്ള നിങ്ങളുടെ സഹായിയാണ്. കുറഞ്ഞ സ്റ്റോക്ക്, കാലാവധി തീരുന്നവ, ഇന്നത്തെ വിൽപ്പന എന്നിവയെക്കുറിച്ച് ചോദിക്കൂ.`,
  mr: (shop, owner) =>
    `नमस्कार ${owner}! ${shop} साठी तुमचा सहाय्यक. कमी साठा, एक्सपायर होणाऱ्या वस्तू, आजची विक्री किंवा सर्वाधिक विकल्या जाणाऱ्या उत्पादनांबद्दल विचारा.`,
};

const OFF_TOPIC_REPLY: Record<LanguageCode, (shop: string) => string> = {
  en: (shop) =>
    `I'm focused only on ${shop}'s inventory, sales, expiry alerts, and restock planning. Try asking: "Which items are low on stock?" or "What are my top-selling products?"`,
  ta: (shop) =>
    `நான் ${shop} கடையின் சரக்கு, விற்பனை, காலாவதி எச்சரிக்கைகள் மற்றும் மறுசரக்கு திட்டமிடலுக்கு மட்டுமே உதவ முடியும். "குறைந்த சரக்கு எவை?" அல்லது "இன்றைய விற்பனை என்ன?" எனக் கேளுங்கள்.`,
  hi: (shop) =>
    `मैं केवल ${shop} की इन्वेंटरी, बिक्री, एक्सपायरी अलर्ट और रीस्टॉक से जुड़े सवालों के जवाब दे सकता हूँ। पूछें: "कम स्टॉक वाले आइटम कौन से हैं?"`,
  te: (shop) =>
    `నేను కేవలం ${shop} ఇన్వెంటరీ, అమ్మకాలు మరియు రీస్టాక్ గురించి మాత్రమే సహాయం చేయగలను. "తక్కువ స్టాక్ ఉన్నవి ఏవి?" అని అడగండి.`,
  kn: (shop) =>
    `ನಾನು ${shop} ನ ದಾಸ್ತಾನು, ಮಾರಾಟ ಮತ್ತು ಮರುಪೂರಣದ ಬಗ್ಗೆ ಮಾತ್ರ ಉತ್ತರಿಸಬಲ್ಲೆ. "ಕಡಿಮೆ ಸ್ಟಾಕ್ ಯಾವುದು?" ಎಂದು ಕೇಳಿ.`,
  ml: (shop) =>
    `എനിക്ക് ${shop}-ന്റെ സ്റ്റോക്ക്, വിൽപ്പന, കാലാവധി എന്നിവയെക്കുറിച്ച് മാത്രമേ ഉത്തരം നൽകാൻ കഴിയൂ. "കുറഞ്ഞ സ്റ്റോക്ക് ഏതൊക്കെയാണ്?" എന്ന് ചോദിക്കൂ.`,
  mr: (shop) =>
    `मी फक्त ${shop} च्या साठा, विक्री आणि रीस्टॉकबद्दलच मदत करू शकतो. "कमी साठा असलेली उत्पादने कोणती?" असे विचारा.`,
};

export const ChatbotWidget: React.FC = () => {
  const { user, business, products, sales, alerts } = useApp();
  const { language } = useI18n();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const shopName = business?.shopName || 'Your Store';
  const ownerName = user?.name?.split(' ')[0] || 'there';
  const currency = business?.settings.currency || 'INR';

  const initialMessage = useMemo<ChatMsg>(
    () => ({
      role: 'assistant',
      text: GREETINGS[language](shopName, ownerName),
    }),
    [language, shopName, ownerName]
  );

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const displayMessages = messages.length > 0 ? messages : [initialMessage];

  const buildPersonalizedReply = (question: string): string => {
    const q = question.toLowerCase();
    const lowItems = products.filter((p) => p.quantity <= p.minimumStock);
    const todaySales = getTodaySales(sales);
    const todayRev = todaySales.reduce((s, x) => s + x.total, 0);
    const totalRev = sales.reduce((s, x) => s + x.total, 0);
    const top = computeTopProducts(sales, products, 30).slice(0, 3);
    const expAlerts = alerts.filter((a) => a.category.includes('expir'));

    if (/low|stock|restock|reorder|empty|out|குறை|தீர்ந்த|कम|तక్కువ|ಕಡಿಮೆ|കുറഞ്ഞ|कमी/.test(q)) {
      if (lowItems.length === 0) {
        return `${shopName}: All ${products.length} products are healthy and above minimum stock.`;
      }
      return `${shopName}: ${lowItems.length} item(s) need restocking — ${lowItems
        .slice(0, 5)
        .map((p) => `${p.name} (${p.quantity} ${p.unit || 'pcs'})`)
        .join(', ')}.`;
    }

    if (/expir|shelf|date|காலாவதி|एक्सपाय|గడువు|ಅವಧಿ|കാലാവധി/.test(q)) {
      if (expAlerts.length === 0) {
        return `${shopName}: No products are currently expired or nearing expiry.`;
      }
      return `${shopName}: ${expAlerts.length} expiry alert(s) — ${expAlerts
        .slice(0, 4)
        .map((a) => a.title)
        .join('; ')}.`;
    }

    if (/top|best|popular|fast|அதிக|शीर्ष|అత్యధిక|ಹೆಚ್ಚು|കൂടുതൽ|सर्वाधिक/.test(q)) {
      if (top.length === 0) {
        return `${shopName}: No sales recorded yet to rank top-selling products.`;
      }
      return `${shopName} top sellers (30d): ${top
        .map((t, i) => `${i + 1}. ${t.productName} (${t.unitsSold} units, ${formatCurrency(t.revenue, currency)})`)
        .join(' | ')}.`;
    }

    if (/sale|revenue|today|profit|money|earn|விற்பனை|வருவாய்|बिक्री|कमाई|అమ్మక|ಆದಾಯ|വിൽപ്പന|विक्री/.test(q)) {
      return `${shopName}: Today's revenue is ${formatCurrency(todayRev, currency)} (${todaySales.length} sales). Overall recorded revenue is ${formatCurrency(totalRev, currency)} across ${sales.length} transactions.`;
    }

    if (/product|item|inventory|how many|count|total|பொருள்|उत्पाद|వస్తువు|ಉತ್ಪನ್ನ|ഉൽപ്പന്ന|उत्पादने/.test(q)) {
      return `${shopName} currently tracks ${products.length} product(s), with ${lowItems.length} low/out of stock and ${expAlerts.length} expiry alert(s).`;
    }

    return OFF_TOPIC_REPLY[language](shopName);
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;
    setInput('');
    setMessages((prev) => [...(prev.length ? prev : [initialMessage]), { role: 'user', text: q }]);
    setLoading(true);

    if (API_BASE) {
      try {
        const resp = await fetch(`${API_BASE}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: q,
            context: {
              shopName,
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
        // Fall through to personalized local store assistant
      }
    }

    const reply = buildPersonalizedReply(q);
    setMessages((prev) => [...prev, { role: 'assistant', text: reply }]);
    setLoading(false);
  };

  return (
    <>
      {open && (
        <div className="fixed bottom-20 right-5 z-50 w-80 sm:w-96 rounded-2xl border border-slate-border dark:border-white/15 bg-white dark:bg-forest shadow-modal flex flex-col overflow-hidden fade-in">
          <div className="flex items-center justify-between bg-forest dark:bg-forest-dark px-4 py-3 text-white border-b border-white/10">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-mint" />
              <span className="text-sm font-bold">Vendora Assistant</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-white/70 hover:text-white transition-colors"
              aria-label="Close assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto p-3 space-y-2.5 bg-ivory/60 dark:bg-forest-dark/50">
            {displayMessages.map((m, idx) => (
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
              <div className="flex items-center gap-2 text-xs text-slate-light dark:text-mint/70 px-2">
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
              className="v-input py-1.5 text-xs flex-1"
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
        className="fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-brand text-white shadow-modal hover:bg-emerald-hover hover:scale-105 active:scale-95 transition-all duration-150"
        aria-label="Open Vendora Assistant"
        title="Vendora Assistant"
      >
        <MessageSquare className="h-5 w-5" />
      </button>
    </>
  );
};
