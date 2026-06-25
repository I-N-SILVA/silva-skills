export type Channel = 'email' | 'sms' | 'push';

export interface NotifyCapabilities {
  email: boolean;
  sms: boolean;
  push: boolean;
  templates: boolean;
}

export interface EmailMessage {
  to: string;
  subject: string;
  /** Either raw html/text, or a templateId + data resolved by the provider. */
  html?: string;
  text?: string;
  templateId?: string;
  data?: Record<string, unknown>;
  from?: string;
}

export interface SmsMessage {
  to: string;
  body: string;
}

export interface NotifyResult {
  id: string;
  channel: Channel;
  to: string;
  status: 'sent' | 'queued';
}
