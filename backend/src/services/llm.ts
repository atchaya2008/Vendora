export interface ChatContext {
  shopName: string;
  businessType: string;
  language: string;
  products: any[];
  sales: any[];
  alerts: any[];
}

export async function generateChatReply(
  question: string,
  ctx: ChatContext
): Promise<{ reply: string; provider: 'openai' | 'gemini' | 'local' }> {
  const systemPrompt = `You are Vendora Assistant for "${ctx.shopName}" (${ctx.businessType} store).
Respond in language code "${ctx.language}" (en=English, ta=Tamil, hi=Hindi, te=Telugu, kn=Kannada, ml=Malayalam, mr=Marathi).
Be concise, practical, and base answers ONLY on this live store data:
- Total products: ${ctx.products.length}
- Active alerts (${ctx.alerts.length}): ${ctx.alerts.slice(0, 6).map((a) => a.title).join('; ') || 'None'}
- Low/out stock items: ${ctx.products.filter((p) => p.quantity <= p.minimumStock).map((p) => `${p.name} (${p.quantity})`).join(', ') || 'None'}
- Recent sales count: ${ctx.sales.length}`;

  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey) {
    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openaiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: question },
          ],
          max_tokens: 300,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as any;
        const text = data?.choices?.[0]?.message?.content;
        if (text) return { reply: text, provider: 'openai' };
      }
    } catch {
      // fall through to Gemini / local
    }
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt}\n\nUser question: ${question}` }] }],
          }),
        }
      );
      if (resp.ok) {
        const data = (await resp.json()) as any;
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return { reply: text, provider: 'gemini' };
      }
    } catch {
      // fall through to local
    }
  }

  // Deterministic local context-aware fallback
  const q = question.toLowerCase();
  const lowItems = ctx.products.filter((p) => p.quantity <= p.minimumStock);
  const totalRev = ctx.sales.reduce((s, x) => s + (Number(x.total) || 0), 0);

  if (q.includes('low') || q.includes('stock') || q.includes('restock') || q.includes('குறை') || q.includes('कम')) {
    const list = lowItems.slice(0, 5).map((p) => `${p.name} (${p.quantity} left)`).join(', ');
    return {
      reply: lowItems.length
        ? `${ctx.shopName}: ${lowItems.length} items need attention — ${list}.`
        : `${ctx.shopName}: All ${ctx.products.length} products are currently above minimum stock.`,
      provider: 'local',
    };
  }

  if (q.includes('expir') || q.includes('காலாவதி') || q.includes('एक्सपाय')) {
    const expAlerts = ctx.alerts.filter((a) => a.category?.includes('expir'));
    return {
      reply: expAlerts.length
        ? `${expAlerts.length} expiry alerts active: ${expAlerts.slice(0, 4).map((a) => a.title).join('; ')}.`
        : 'No products or batches are currently flagged for expiry.',
      provider: 'local',
    };
  }

  if (q.includes('sale') || q.includes('revenue') || q.includes('விற்பனை') || q.includes('बिक्री')) {
    return {
      reply: `${ctx.shopName} has ${ctx.sales.length} recorded sales totaling ₹${totalRev.toLocaleString('en-IN')}.`,
      provider: 'local',
    };
  }

  return {
    reply: `${ctx.shopName} (${ctx.businessType}): ${ctx.products.length} products tracked, ${lowItems.length} low/out of stock, ${ctx.alerts.length} active alerts, and ${ctx.sales.length} sales recorded. Ask me about low stock, expiry, or sales!`,
    provider: 'local',
  };
}
