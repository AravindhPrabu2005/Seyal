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
  'skypeuripreview',
  'snapchat',
  'bitlybot',
  'xing-contenttabreceiver',
];

const stripHtml = (html = '') => {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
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

  // Default fallback values
  let noteTitle = 'Shared Note | Seyal';
  let rawTitle = 'Shared Note';
  let noteSnippet = 'View this Notion-grade document on Seyal — Unified Productivity Platform.';
  let noteCover = `https://${host}/og-banner.png`;
  let noteAuthor = 'Seyal Member';
  let noteIcon = '📝';

  // Fetch live note from Seyal API
  try {
    const apiRes = await fetch(
      `https://0ghmafww24.execute-api.eu-north-1.amazonaws.com/default/Seyal_Server/api/notes/public/${encodeURIComponent(shareId)}`
    );
    if (apiRes.ok) {
      const data = await apiRes.json();
      if (data?.data) {
        const note = data.data;
        rawTitle = note.title || 'Untitled';
        noteTitle = `${rawTitle} | Seyal`;
        noteAuthor = note.authorName || 'Seyal Member';
        noteIcon = note.icon || '📝';

        const plain = stripHtml(note.content || '');
        if (plain) {
          noteSnippet = plain.length > 160 ? plain.slice(0, 157) + '...' : plain;
        } else {
          noteSnippet = `Published by ${noteAuthor} • Seyal Unified Productivity Suite`;
        }

        if (note.cover && note.cover.startsWith('https://')) {
          noteCover = note.cover;
        }
      }
    }
  } catch (err) {
    // Graceful fallback to defaults
  }

  // Construct dynamic Open Graph & Twitter meta tags (Notion standard)
  const dynamicMetaTags = `
    <title>${escapeHtml(noteTitle)}</title>
    <meta name="title" content="${escapeHtml(noteTitle)}" />
    <meta name="description" content="${escapeHtml(noteSnippet)}" />
    <meta name="author" content="${escapeHtml(noteAuthor)}" />

    <!-- Open Graph / Facebook / WhatsApp -->
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Seyal" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:title" content="${escapeHtml(noteTitle)}" />
    <meta property="og:description" content="${escapeHtml(noteSnippet)}" />
    <meta property="og:image" content="${escapeHtml(noteCover)}" />
    <meta property="og:image:secure_url" content="${escapeHtml(noteCover)}" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeHtml(noteTitle)}" />

    <!-- Twitter Cards -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:url" content="${escapeHtml(canonicalUrl)}" />
    <meta name="twitter:title" content="${escapeHtml(noteTitle)}" />
    <meta name="twitter:description" content="${escapeHtml(noteSnippet)}" />
    <meta name="twitter:image" content="${escapeHtml(noteCover)}" />
    <meta name="twitter:image:alt" content="${escapeHtml(noteTitle)}" />
  `;

  // Real human browser: load index.html and cleanly REPLACE all default static tags with note tags
  if (!isBot && req.query.ssr !== 'true') {
    try {
      const indexRes = await fetch(`${proto}://${host}/index.html`, { cache: 'no-store' });
      if (indexRes.ok) {
        let indexHtml = await indexRes.text();

        // 1. Strip all existing static social & title tags to prevent crawler duplicates
        indexHtml = indexHtml
          .replace(/<title>[\s\S]*?<\/title>/gi, '')
          .replace(/<meta\s+name=["']description["'][^>]*>\s*/gi, '')
          .replace(/<meta\s+property=["']og:[^"']*["'][^>]*>\s*/gi, '')
          .replace(/<meta\s+name=["']twitter:[^"']*["'][^>]*>\s*/gi, '');

        // 2. Insert note-specific dynamic meta tags right before </head>
        indexHtml = indexHtml.replace('</head>', `${dynamicMetaTags}\n</head>`);

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=300');
        return res.status(200).send(indexHtml);
      }
    } catch (e) {
      // Fallback to botHtml if fetching index.html fails
    }
  }

  // Pure HTML for social media crawler bots (WhatsApp, Telegram, Twitter, LinkedIn, etc.)
  const botHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${dynamicMetaTags}
  </head>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; padding: 2rem; max-width: 800px; margin: 0 auto; color: #0f172a; line-height: 1.6;">
    <header style="margin-bottom: 2rem; border-bottom: 1px solid #e2e8f0; padding-bottom: 1.5rem;">
      <div style="font-size: 3rem; margin-bottom: 0.5rem;">${escapeHtml(noteIcon)}</div>
      <h1 style="font-size: 2.25rem; font-weight: 800; margin: 0 0 0.5rem 0; letter-spacing: -0.025em;">${escapeHtml(rawTitle)}</h1>
      <p style="color: #64748b; font-size: 0.875rem; margin: 0;">Published by <strong>${escapeHtml(noteAuthor)}</strong> on Seyal</p>
    </header>
    <main style="font-size: 1.125rem; color: #334155;">
      <p>${escapeHtml(noteSnippet)}</p>
      <div style="margin-top: 2rem;">
        <a href="${escapeHtml(canonicalUrl)}" style="display: inline-block; background: #6366f1; color: #ffffff; padding: 0.75rem 1.5rem; border-radius: 0.75rem; text-decoration: none; font-weight: 600;">
          Read full document in Seyal &rarr;
        </a>
      </div>
    </main>
  </body>
</html>`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=300');
  return res.status(200).send(botHtml);
}
