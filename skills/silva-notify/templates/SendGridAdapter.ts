/**
 * TEMPLATE, SendGridAdapter. Implements BaseNotificationAdapter on SendGrid.
 * Lazy-import @sendgrid/mail. Supports raw html/text and dynamic templates.
 * Reference, not compiled here. Replace @yourorg/* paths.
 */
import sgMail from '@sendgrid/mail';

import { BaseNotificationAdapter, NotifyError, NOTIFY_ERROR_CODES } from '@yourorg/notify-kit';
import type { EmailMessage, NotifyCapabilities, NotifyResult } from '@yourorg/notify-kit';

export interface SendGridConfig {
  apiKey: string;
  defaultFrom: string;
}

export class SendGridAdapter extends BaseNotificationAdapter {
  readonly name = 'sendgrid';
  readonly capabilities: NotifyCapabilities = { email: true, sms: false, push: false, templates: true };

  constructor(config: SendGridConfig) {
    super();
    sgMail.setApiKey(config.apiKey);
    this.from = config.defaultFrom;
  }
  private readonly from: string;

  async sendEmail(message: EmailMessage): Promise<NotifyResult> {
    this.assertEmail(message.to);
    try {
      const [res] = await sgMail.send(
        message.templateId
          ? { to: message.to, from: message.from ?? this.from, templateId: message.templateId, dynamicTemplateData: message.data }
          : { to: message.to, from: message.from ?? this.from, subject: message.subject, html: message.html, text: message.text ?? '' },
      );
      return {
        id: res.headers['x-message-id'] ?? 'unknown',
        channel: 'email',
        to: message.to,
        status: res.statusCode < 300 ? 'sent' : 'queued',
      };
    } catch (err) {
      throw new NotifyError('sendgrid send failed', NOTIFY_ERROR_CODES.SEND_FAILED, { cause: String(err) });
    }
  }
}
