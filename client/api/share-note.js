import fs from 'fs';
import path from 'path';

const BOT_USER_AGENTS = [
  'whatsapp',
  'facebookexternalhit',
  'facebot',
  'twitterbot',
  'telegrambot',
  'linkedinbot',
  'slackbot',
  'discordbot',
  'applebot',
  'pinterest',
  'googlebot',
  'bingbot',
];

const stripHtml = (html = '') => {
  return html
    .replace(/<[^>]*>?/gm, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
};

const escapeHtml = (str = '') => {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

export default async function handler(req, res) {
  const { shareId } = req.query;
  const userAgent = (req.headers['user-agent'] || '').toLowerCase();
  const isBot = BOT_USER_AGENTS.some((bot) => userAgent.includes(bot));

  const host = req.headers['x-forwarded-host'] || req.headers.host || 'seyal-pro.vercel.app';
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const canonicalUrl = `${proto}://${host}/share/note/${shareId}`;

  // If this is a real user in a browser, redirect to the SPA or let Vercel deliver the SPA
  // However, for social preview crawlers (WhatsApp, Facebook, Twitter, Telegram, Discord, etc.),
  // we immediately fetch the note and return rich Open Graph + Twitter Card + Article HTML tags!
  let noteTitle = 'Shared Note';
  let noteSnippet = 'View this Notion-grade document on Seyal — Unified Productivity Platform.';
  let noteAuthor = 'Seyal';
  let noteCover = `https://${host}/logo.png`;
  let noteIcon = '📝';

  try {
    const apiRes = await fetch(
      `https://0ghmafww24.execute-api.eu-north-1.amazonaws.com/default/Seyal_Server/api/notes/public/${encodeURIComponent(shareId)}`,
      { headers: { 'Accept': 'application/json' } }
    );
    if (apiRes.ok) {
      const data = await apiRes.json();
      if (data?.success && data?.data) {
        const note = data.data;
        noteTitle = note.title ? `${note.title} | Seyal` : 'Shared Note | Seyal';
        noteAuthor = note.authorName || 'Seyal Member';
        noteIcon = note.icon || '📝';

        const plainContent = stripHtml(note.content);
        if (plainContent) {
          noteSnippet = plainContent.length > 200 ? `${plainContent.slice(0, 197)}...` : plainContent;
        } else {
          noteSnippet = `Published by ${noteAuthor} on Seyal Workspace.`;
        }

        if (note.cover && note.cover.startsWith('http')) {
          noteCover = note.cover;
        }
      }
    }
  } catch (err) {
    // If backend fetch times out, use default fallback values
  }

  // If a real human browser lands on /share/note/:shareId, we still provide full SSR meta tags
  // AND the SPA JS bundle will automatically hydrate it in React Router!
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
    <title>${escapeHtml(noteTitle)}</title>
    
    <!-- Primary Meta Tags -->
    <meta name="title" content="${escapeHtml(noteTitle)}" />
    <meta name="description" content="${escapeHtml(noteSnippet)}" />
    <meta name="author" content="${escapeHtml(noteAuthor)}" />

    <!-- Open Graph / Facebook / WhatsApp / LinkedIn -->
    <meta property="og:type" content="article" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:site_name" content="Seyal" />
    <meta property="og:title" content="${escapeHtml(noteTitle)}" />
    <meta property="og:description" content="${escapeHtml(noteSnippet)}" />
    <meta property="og:image" content="${escapeHtml(noteCover)}" />
    <meta property="og:image:alt" content="${escapeHtml(noteTitle)}" />

    <!-- Twitter Card -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${escapeHtml(canonicalUrl)}" />
    <meta name="twitter:title" content="${escapeHtml(noteTitle)}" />
    <meta name="twitter:description" content="${escapeHtml(noteSnippet)}" />
    <meta name="twitter:image" content="${escapeHtml(noteCover)}" />

    <!-- Favicon & PWA -->
    <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=3" />
    <link rel="icon" type="image/png" sizes="192x192" href="/logo-192.png?v=3" />
    <link rel="icon" type="image/png" sizes="512x512" href="/logo.png?v=3" />
    <link rel="manifest" href="/manifest.json?v=3" />
    <meta name="theme-color" content="#6366f1" />

    <!-- Google Fonts -->
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
  </head>
  <body class="bg-slate-950 text-slate-100 antialiased selection:bg-indigo-500 selection:text-white">
    <div id="root">
      <noscript>
        <div style="font-family: sans-serif; max-width: 720px; margin: 40px auto; padding: 20px;">
          <h1>${escapeHtml(noteIcon)} ${escapeHtml(noteTitle)}</h1>
          <p style="color: #64748b;">Published by ${escapeHtml(noteAuthor)}</p>
          <hr style="border: 0; border-top: 1px solid #334155; margin: 20px 0;" />
          <div>${escapeHtml(noteSnippet)}</div>
        </div>
      </noscript>
    </div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
  return res.status(200).send(html);
}
