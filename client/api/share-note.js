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
  'meta-externalagent',
  'meta-externalfetcher',
  'vkshare',
  'w3c_validator',
  'redditbot',
  'quora link preview',
  'rogerbot',
  'showyoubot',
  'outbrain',
  'pinterest/0.',
  'developers.google.com/+/web/snippet',
  'slack-imgproxy',
  'embedly',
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

  // If a real human browser loads the page, fetch production index.html from origin and inject the dynamic meta tags
  if (!isBot && req.query.ssr !== 'true') {
    try {
      const indexRes = await fetch(`${proto}://${host}/index.html`, { cache: 'no-store' });
      if (indexRes.ok) {
        let indexHtml = await indexRes.text();
        
        let noteTitle = 'Shared Note | Seyal';
        let noteSnippet = 'View this Notion-grade document on Seyal — Unified Productivity Platform.';
        let noteCover = `https://${host}/og-banner.png`;
        let noteAuthor = 'Seyal';

        try {
          const apiRes = await fetch(
            `https://0ghmafww24.execute-api.eu-north-1.amazonaws.com/default/Seyal_Server/api/notes/public/${encodeURIComponent(shareId)}`
          );
          if (apiRes.ok) {
            const data = await apiRes.json();
            if (data?.data) {
              const note = data.data;
              noteTitle = note.title ? `${note.title} | Seyal` : 'Shared Note | Seyal';
              noteAuthor = note.authorName || 'Seyal Member';
              const plain = stripHtml(note.content);
              noteSnippet = plain ? (plain.length > 200 ? plain.slice(0, 197) + '...' : plain) : `Published by ${noteAuthor}`;
              if (note.cover && note.cover.startsWith('http')) {
                noteCover = note.cover;
              }
            }
          }
        } catch {}

        // Replace meta tags in indexHtml
        indexHtml = indexHtml
          .replace(/<title>.*?<\/title>/, `<title>${escapeHtml(noteTitle)}</title>`)
          .replace(
            '</head>',
            `  <meta property="og:type" content="article" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:site_name" content="Seyal" />
  <meta property="og:title" content="${escapeHtml(noteTitle)}" />
  <meta property="og:description" content="${escapeHtml(noteSnippet)}" />
  <meta property="og:image" content="${escapeHtml(noteCover)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(noteCover)}" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="${escapeHtml(noteTitle)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(noteTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(noteSnippet)}" />
  <meta name="twitter:image" content="${escapeHtml(noteCover)}" />
  <meta name="author" content="${escapeHtml(noteAuthor)}" />
</head>`
          );

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.status(200).send(indexHtml);
      }
    } catch (e) {
      // Fallback
    }
  }

  // Fallback for social preview scrapers (WhatsApp, Twitter, Telegram, Facebook, etc.)
  let noteTitle = 'Shared Note | Seyal';
  let noteSnippet = 'View this Notion-grade document on Seyal — Unified Productivity Platform.';
  let noteAuthor = 'Seyal';
  let noteCover = `https://${host}/og-banner.png`;
  let noteIcon = '📝';

  try {
    const apiRes = await fetch(
      `https://0ghmafww24.execute-api.eu-north-1.amazonaws.com/default/Seyal_Server/api/notes/public/${encodeURIComponent(shareId)}`
    );
    if (apiRes.ok) {
      const data = await apiRes.json();
      if (data?.data) {
        const note = data.data;
        noteTitle = note.title ? `${note.title} | Seyal` : 'Shared Note | Seyal';
        noteAuthor = note.authorName || 'Seyal Member';
        noteIcon = note.icon || '📝';
        const plain = stripHtml(note.content);
        noteSnippet = plain ? (plain.length > 200 ? plain.slice(0, 197) + '...' : plain) : `Published by ${noteAuthor}`;
        if (note.cover && note.cover.startsWith('http')) {
          noteCover = note.cover;
        }
      }
    }
  } catch {}

  const botHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(noteTitle)}</title>
    <meta name="title" content="${escapeHtml(noteTitle)}" />
    <meta name="description" content="${escapeHtml(noteSnippet)}" />
    <meta name="author" content="${escapeHtml(noteAuthor)}" />
    <meta property="og:type" content="article" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:site_name" content="Seyal" />
    <meta property="og:title" content="${escapeHtml(noteTitle)}" />
    <meta property="og:description" content="${escapeHtml(noteSnippet)}" />
    <meta property="og:image" content="${escapeHtml(noteCover)}" />
    <meta property="og:image:secure_url" content="${escapeHtml(noteCover)}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeHtml(noteTitle)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(noteTitle)}" />
    <meta name="twitter:description" content="${escapeHtml(noteSnippet)}" />
    <meta name="twitter:image" content="${escapeHtml(noteCover)}" />
  </head>
  <body>
    <h1>${escapeHtml(noteIcon)} ${escapeHtml(noteTitle)}</h1>
    <p>${escapeHtml(noteSnippet)}</p>
  </body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.status(200).send(botHtml);
}
