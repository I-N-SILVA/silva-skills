import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BaseNotificationAdapter, MockNotificationAdapter, NotifyError } from '../src/index.js';

test('sendEmail records to the outbox and returns a result', async () => {
  const notify = new MockNotificationAdapter();
  const res = await notify.sendEmail({ to: 'ian@example.com', subject: 'Hi', text: 'hello' });
  assert.equal(res.status, 'sent');
  assert.equal(res.channel, 'email');
  assert.equal(notify.emails.length, 1);
  assert.equal(notify.emails[0]?.subject, 'Hi');
});

test('invalid recipient throws INVALID_RECIPIENT', async () => {
  const notify = new MockNotificationAdapter();
  await assert.rejects(
    notify.sendEmail({ to: 'not-an-email', subject: 'x' }),
    (e: NotifyError) => e.code === 'NOTIFY_INVALID_RECIPIENT',
  );
  assert.equal(notify.emails.length, 0);
});

test('sendSms records to the sms outbox', async () => {
  const notify = new MockNotificationAdapter();
  await notify.sendSms({ to: '+15550001111', body: 'code 123' });
  assert.equal(notify.sms.length, 1);
  assert.equal(notify.sms[0]?.body, 'code 123');
});

test('email-only adapter inherits a throwing sendSms default', async () => {
  class EmailOnly extends BaseNotificationAdapter {
    readonly name = 'email-only';
    readonly capabilities = { email: true, sms: false, push: false, templates: false };
    async sendEmail(): Promise<never> { throw new Error('n/a'); }
  }
  await assert.rejects(
    new EmailOnly().sendSms({ to: '+1', body: 'x' }),
    (e: NotifyError) => e.code === 'NOTIFY_NOT_IMPLEMENTED',
  );
});
