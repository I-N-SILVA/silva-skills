/**
 * @yourorg/notify-kit. Swappable email/SMS/push behind Core.notifications.
 * BaseNotificationAdapter + MockNotificationAdapter (inspectable outbox), with
 * SendGrid/Twilio as vendor templates. Zero runtime deps in the core.
 */
export { BaseNotificationAdapter } from './BaseNotificationAdapter.js';
export { MockNotificationAdapter } from './MockNotificationAdapter.js';
export { NotifyError, NOTIFY_ERROR_CODES, notifyNotImplemented } from './errors.js';
export type { Channel, EmailMessage, NotifyCapabilities, NotifyResult, SmsMessage } from './types.js';
