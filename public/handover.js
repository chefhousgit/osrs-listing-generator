// Buyer handover message, sent to the buyer after a sale. Shared by the listing page (app.js)
// and the Orders page (orders.js).

const HANDOVER_THANKS = 'Please send a message confirming you have logged into the account so I can remove the account details from my panel. If you have any other questions or concerns feel free to reach out. Thank you!';

// No links: Eldorado blocks extra links in buyer messages.
window.HANDOVER_TEMPLATE = `RSN: {rsn}
2FA Secret Key:

You can search "OTP Generator" and use one to generate your 6 digit code using the secret key above.

${HANDOVER_THANKS}`;

// Login method "email2fa": no authenticator on the account, Jagex sends the login code to the email.
window.HANDOVER_TEMPLATE_EMAIL = `RSN: {rsn}
2FA: by email (no authenticator). When the login asks for a code, Jagex sends it to the account's email.

${HANDOVER_THANKS}`;

window.handoverTemplate = function (loginMethod) {
  return loginMethod === 'email2fa' ? window.HANDOVER_TEMPLATE_EMAIL : window.HANDOVER_TEMPLATE;
};

// Put a 2FA secret key on the "2FA Secret Key:" line of a message (added at the end if missing).
window.withSecretKey = function (text, key) {
  const line = /^2FA Secret Key:.*$/m;
  return line.test(text) ? text.replace(line, '2FA Secret Key: ' + key) : text.replace(/\s*$/, '') + '\n2FA Secret Key: ' + key;
};

// The full message for an account: RSN and (if known, and not email 2FA) its 2FA secret key filled in.
window.buildHandover = function (rsn, key, loginMethod) {
  const text = window.handoverTemplate(loginMethod).replace('{rsn}', rsn || '');
  return key && loginMethod !== 'email2fa' ? window.withSecretKey(text, key) : text;
};
