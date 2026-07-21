// Vercel serverless function: POST /api/send
// Sends the portfolio contact form via the Resend API.
//
// Required environment variable (set in Vercel dashboard -> Settings -> Environment Variables):
//   RESEND_API_KEY   your Resend API key
//
// Optional environment variables:
//   TO_EMAIL         where messages should be delivered (defaults to taranbaatth@gmail.com)
//   FROM_EMAIL       sender address (defaults to Resend's shared test sender, which only
//                     delivers to the email address on your Resend account until you verify
//                     your own domain — see the deployment notes for details)

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitize(str) {
  return String(str).replace(/[\r\n]/g, ' ').trim();
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  try {
    const body = req.body || {};
    const name = typeof body.name === 'string' ? sanitize(body.name) : '';
    const email = typeof body.email === 'string' ? sanitize(body.email) : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    // Server-side validation — never trust the client.
    if (!name || name.length > 200) {
      return res.status(400).json({ error: 'Enter a valid name.' });
    }
    if (!email || !EMAIL_REGEX.test(email) || email.length > 200) {
      return res.status(400).json({ error: 'Enter a valid email address.' });
    }
    if (!message || message.length < 10 || message.length > 5000) {
      return res.status(400).json({ error: 'Message must be between 10 and 5000 characters.' });
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error('RESEND_API_KEY is not set.');
      return res.status(500).json({ error: 'Email service is not configured yet.' });
    }

    const toEmail = process.env.TO_EMAIL || 'taranbaatth@gmail.com';
    const fromEmail = process.env.FROM_EMAIL || 'Portfolio <onboarding@resend.dev>';

    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: toEmail,
        reply_to: email,
        subject: `Portfolio contact from ${name}`,
        text: `${message}\n\n— ${name} (${email})`,
      }),
    });

    if (!resendResponse.ok) {
      const errText = await resendResponse.text().catch(() => '');
      console.error('Resend API error:', resendResponse.status, errText);
      return res.status(502).json({ error: 'Could not send the message right now. Please try again later.' });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Unexpected error in /api/send:', err);
    return res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
}
