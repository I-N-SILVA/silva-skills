/**
 * BaseNotificationAdapter. The contract every email/SMS/push provider
 * implements, behind Core.notifications. sendEmail is the baseline; sms/push
 * have throwing defaults so an email-only provider compiles. Basic recipient
 * validation lives here so every adapter inherits it.
 */
import { NotifyError, NOTIFY_ERROR_CODES, notifyNotImplemented } from './errors.js';
import type { EmailMessage, NotifyCapabilities, NotifyResult, SmsMessage } from './types.js';

export abstract class BaseNotificationAdapter {
  abstract readonly name: string;
  abstract readonly capabilities: NotifyCapabilities;

  abstract sendEmail(message: EmailMessage): Promise<NotifyResult>;

  async sendSms(_message: SmsMessage): Promise<NotifyResult> {
    throw notifyNotImplemented(this.name, 'sendSms');
  }

  /** Shared guard subclasses can call. Throws INVALID_RECIPIENT. */
  protected assertEmail(to: string): void {
    if (!to || !to.includes('@')) {
      throw new NotifyError(`Invalid email recipient '${to}'`, NOTIFY_ERROR_CODES.INVALID_RECIPIENT, { to });
    }
  }

  async initialize(): Promise<void> {
    return;
  }
}
