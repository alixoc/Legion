import { createSessionCookie, requireSameOrigin, verifyEditorPassword } from './_lib/auth.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  if (!requireSameOrigin(req, res)) return;
  try {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || !verifyEditorPassword(password)) return res.status(401).json({ error: 'Incorrect editor password.' });
    res.setHeader('Set-Cookie', createSessionCookie());
    return res.status(200).json({ authenticated: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Editor login is not configured. Check Vercel environment variables.' });
  }
}
