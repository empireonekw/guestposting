// Module 12: the emails our team can edit in Admin → Email templates.
// Subjects and bodies are plain text with {{placeholders}}; a blank line
// starts a new paragraph. The server puts them into the branded email
// layout (src/server/emailTemplates.js), so nobody edits raw HTML.

export const EMAIL_TEMPLATES = {
  welcome: {
    label: 'Welcome',
    when: 'Sent right after someone creates an account.',
    vars: { name: 'Their name', site: 'The site name', link: 'Where to start' },
    button: 'Find websites',
    subject: 'Welcome to {{site}}',
    body: 'Hi {{name}},\n\nThanks for joining {{site}}. You can now find real publishers by niche, country and authority, and order guest posts and link insertions with one form.\n\nEvery link is checked when it goes live, and again every month.\n\nIf you have a question, just reply to this email.',
  },
  password_reset: {
    label: 'Password reset code',
    when: 'Sent when someone asks for a password reset. Keep {{code}} in it.',
    vars: { name: 'Their name', site: 'The site name', code: 'The 6-digit code' },
    required: ['code'],
    subject: '{{site}}: your password reset code',
    body: 'Hi {{name}},\n\nYour password reset code is: {{code}}\n\nThe code works for 10 minutes. If you didn’t ask for it, you can ignore this email; your password stays the same.',
  },
  notification: {
    label: 'Order and account updates',
    when: 'The frame around every order, package and account update email. Keep {{message}} in it.',
    vars: { name: 'Their name', site: 'The site name', message: 'The update itself' },
    required: ['message'],
    button: '(the button for that update)',
    subject: '',
    body: 'Hi {{name}},\n\n{{message}}',
  },
  contact_reply: {
    label: 'Reply to a contact message',
    when: 'Sent when our team replies in Admin → Contact inbox. Keep {{reply}} in it.',
    vars: { name: 'Their name', site: 'The site name', reply: 'Our reply', ref: 'The ticket number', original: 'Their message' },
    required: ['reply'],
    subject: 'Re: your message to {{site}} [#{{ref}}]',
    body: 'Hi {{name}},\n\n{{reply}}\n\n— The {{site}} team\n\nYour message (#{{ref}}):\n{{original}}',
  },
};

export const TEMPLATE_KEYS = Object.keys(EMAIL_TEMPLATES);

// Sample values for the preview and the test email.
export const SAMPLE_VARS = {
  name: 'Alex',
  code: '482913',
  link: '/sites',
  message: 'The publisher of example.com published your post. Check it and approve the order.',
  reply: 'Thanks for getting in touch. Yes, we can help with that: here is what to do next.',
  ref: 'K7Q2MD',
  original: 'Hello, can you help me choose sites for a SaaS brand?',
};
