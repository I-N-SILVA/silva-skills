/**
 * MockNotificationAdapter. Records everything it "sends" into an inspectable
 * outbox so tests assert on notifications without a live provider. Validates
 * recipients via the Base guard. Supports email + sms.
 */
import { BaseNotificationAdapter } from './BaseNotificationAdapter.js';
import type { EmailMessage, NotifyCapabilities, NotifyResult, SmsMessage } from './types.js';

let counter = 0;
const id = (): string => `msg_${Date.now()}_${counter++}`;

export class MockNotificationAdapter extends BaseNotificationAdapter {
  readonly name = 'mock';
  readonly capabilities: NotifyCapabilities = { email: true, sms: true, push: false, templates: true };

  /** Inspect these in tests. */
  readonly emails: EmailMessage[] = [];
  readonly sms: SmsMessage[] = [];

  async sendEmail(message: EmailMessage): Promise<NotifyResult> {
    this.assertEmail(message.to);
    this.emails.push(message);
    return { id: id(), channel: 'email', to: message.to, status: 'sent' };
  }

  override async sendSms(message: SmsMessage): Promise<NotifyResult> {
    this.sms.push(message);
    return { id: id(), channel: 'sms', to: message.to, status: 'sent' };
  }
}
