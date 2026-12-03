import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emailLink, inviteMessage, textLink } from '../src/inviteMessage.js';

const url = 'https://fast-app-cs499.web.app/?group=8fK2pQ&invite=Qx7mR4';
const message = inviteMessage({ patientName: 'Rose', email: 'jane.lee@gmail.com', url });

test('the message has the link, the address to sign in with, the steps and the bookmark tip', () => {
  assert.equal(message.subject, "Join Rose's care team on FASTapp");
  assert.equal(message.body, [
    "Join Rose's care team on FASTapp so we can record stories together.",
    '',
    `1. Open: ${url}`,
    '2. Sign in with jane.lee@gmail.com',
    '3. Tap Join',
    '',
    'Bookmark the link to come back anytime.',
  ].join('\n'));
});

test('the email link fills in the address, subject and body', () => {
  const link = new URL(emailLink({ email: 'jane.lee@gmail.com', ...message }));
  assert.equal(link.protocol, 'mailto:');
  assert.equal(link.pathname, 'jane.lee@gmail.com');
  assert.equal(link.searchParams.get('subject'), message.subject);
  assert.equal(link.searchParams.get('body'), message.body.replace(/\n/g, '\r\n'));
});

test("the invite link's & and the patient's name don't break the email or text link", () => {
  const tricky = inviteMessage({ patientName: 'Ann & Bo #1?', email: 'a+b@example.com', url });
  const mail = new URL(emailLink({ email: 'a+b@example.com', ...tricky }));
  assert.equal(mail.pathname, 'a+b@example.com');
  assert.equal(mail.searchParams.get('subject'), "Join Ann & Bo #1?'s care team on FASTapp");
  assert.equal(mail.searchParams.get('body'), tricky.body.replace(/\n/g, '\r\n'));
  assert.equal(new URL(textLink(tricky.body)).searchParams.get('body'), tricky.body);
});

test('the text link opens Messages with the body', () => {
  const link = textLink(message.body);
  assert.ok(link.startsWith('sms:?&body='));
  assert.equal(decodeURIComponent(link.slice('sms:?&body='.length)), message.body);
});
