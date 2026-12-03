// The invite a lead caregiver or administrator sends, written once so the email and the text say the same
// thing. The app can't send email on Firebase's free plan, so both open the sender's own email or
// Messages app with it filled in.

// { subject, body } for inviting `email` to `patientName`'s care team with the invite link `url`.
export function inviteMessage({ patientName, email, url }) {
  return {
    subject: `Join ${patientName}'s care team on FASTapp`,
    body: [
      `Join ${patientName}'s care team on FASTapp so we can record stories together.`,
      '',
      `1. Open: ${url}`,
      `2. Sign in with ${email}`,
      '3. Tap Join',
      '',
      'Bookmark the link to come back anytime.',
    ].join('\n'),
  };
}

// A mailto: link that opens a new email with the address, subject and body filled in.
// The address stays readable (some email apps don't decode %40); only characters that would end it are
// encoded. Line breaks are CRLF, as mailto: bodies expect.
export function emailLink({ email, subject, body }) {
  const to = email.replace(/[%?&#]/g, encodeURIComponent);
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;
}

// An sms: link that opens Messages with the body filled in, on phones that support it.
// "sms:?&body=" is the form both iPhones and Android phones read.
export function textLink(body) {
  return `sms:?&body=${encodeURIComponent(body)}`;
}
