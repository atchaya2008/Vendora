export interface WhatsAppAlertResult {
  sent: boolean;
  provider: 'twilio' | 'whatsapp-cloud' | 'wa-link';
  to: string;
  message: string;
  waLink: string;
  sid?: string;
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

export async function sendWhatsAppAlert(
  phoneRaw: string,
  message: string
): Promise<WhatsAppAlertResult> {
  const to = normalizePhone(phoneRaw);
  const waDigits = to.replace(/\D/g, '');
  const waLink = `https://wa.me/${waDigits}?text=${encodeURIComponent(message)}`;

  const twilioSid = process.env.TWILIO_ACCOUNT_SID;
  const twilioToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioFrom = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886';

  if (twilioSid && twilioToken) {
    const body = new URLSearchParams({
      From: twilioFrom.startsWith('whatsapp:') ? twilioFrom : `whatsapp:${twilioFrom}`,
      To: `whatsapp:${to}`,
      Body: message,
    });
    const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
    const resp = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      }
    );
    if (resp.ok) {
      const data = (await resp.json()) as { sid?: string };
      return { sent: true, provider: 'twilio', to, message, waLink, sid: data.sid };
    }
  }

  // Fallback: return direct WhatsApp Web/App link so user can dispatch immediately
  return {
    sent: false,
    provider: 'wa-link',
    to,
    message,
    waLink,
  };
}
