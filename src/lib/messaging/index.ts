export interface SendResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface WhatsAppSender {
  send(phone: string, text: string): Promise<SendResult>;
}

export class TwilioWhatsAppSender implements WhatsAppSender {
  private accountSid = process.env.TWILIO_ACCOUNT_SID || '';
  private authToken = process.env.TWILIO_AUTH_TOKEN || '';
  private fromNumber = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886'; // default Twilio sandbox number

  async send(phone: string, text: string): Promise<SendResult> {
    if (!this.accountSid || !this.authToken) {
      console.warn('⚠️ TWILIO CREDENTIALS MISSING. WhatsApp Digest bypassed to console:');
      console.log(`[Twilio Bypass] TO: ${phone}\n[Twilio Bypass] BODY:\n${text}\n--------------------`);
      return { success: true, messageId: `mock-twilio-${Date.now()}` };
    }

    // Format phone number to E.164 with whatsapp: prefix
    let formattedPhone = phone.trim();
    if (!formattedPhone.startsWith('whatsapp:')) {
      if (!formattedPhone.startsWith('+')) {
        // Assume Indian country code if not specified and length is 10 digits
        if (formattedPhone.length === 10) {
          formattedPhone = '+91' + formattedPhone;
        } else {
          formattedPhone = '+' + formattedPhone;
        }
      }
      formattedPhone = `whatsapp:${formattedPhone}`;
    }

    const url = `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`;
    const authString = Buffer.from(`${this.accountSid}:${this.authToken}`).toString('base64');

    const params = new URLSearchParams();
    params.append('To', formattedPhone);
    params.append('From', this.fromNumber);
    params.append('Body', text);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${authString}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      const data = await response.json();

      if (response.ok) {
        return { success: true, messageId: data.sid };
      } else {
        console.error('Twilio Send Error Response:', data);
        return { success: false, error: data.message || `Twilio error code: ${data.code}` };
      }
    } catch (err: any) {
      console.error('Twilio Fetch Exception:', err);
      return { success: false, error: err.message || String(err) };
    }
  }
}

export class CustomGatewaySender implements WhatsAppSender {
  async send(phone: string, text: string): Promise<SendResult> {
    // OpenClaw Gateway implementation placeholder
    console.log(`📡 [Custom OpenClaw Gateway Sender]\nTO: ${phone}\nBODY:\n${text}\n--------------------`);
    return { 
      success: true, 
      messageId: `custom-gateway-${Date.now()}` 
    };
  }
}

export function getWhatsAppSender(): WhatsAppSender {
  const provider = process.env.MESSAGING_PROVIDER || 'custom';
  if (provider.toLowerCase() === 'twilio') {
    return new TwilioWhatsAppSender();
  }
  return new CustomGatewaySender();
}
