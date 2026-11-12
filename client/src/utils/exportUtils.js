// Utility for Exporting Seyal Notes to Markdown, PDF, and HTML

export function htmlToMarkdown(html = '', title = 'Untitled') {
  if (!html) return `# ${title}\n\n`;

  const container = document.createElement('div');
  container.innerHTML = html;

  let md = `# ${title}\n\n`;

  function walk(node, listType = null, listIdx = 1) {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const tag = node.tagName.toLowerCase();
    const children = Array.from(node.childNodes).map((c) => walk(c, listType, listIdx)).join('');

    switch (tag) {
      case 'h1':
        return `\n# ${children.trim()}\n\n`;
      case 'h2':
        return `\n## ${children.trim()}\n\n`;
      case 'h3':
        return `\n### ${children.trim()}\n\n`;
      case 'p':
        return `${children.trim()}\n\n`;
      case 'strong':
      case 'b':
        return `**${children.trim()}**`;
      case 'em':
      case 'i':
        return `*${children.trim()}*`;
      case 'code':
        return `\`${children.trim()}\``;
      case 'pre':
        return `\n\`\`\`\n${children.trim()}\n\`\`\`\n\n`;
      case 'blockquote':
        return `\n> ${children.trim()}\n\n`;
      case 'hr':
        return `\n---\n\n`;
      case 'ul':
        return `\n${children}\n`;
      case 'ol':
        return `\n${children}\n`;
      case 'li':
        return `- ${children.trim()}\n`;
      case 'div':
        if (node.classList?.contains('checklist-item')) {
          const isChecked = node.querySelector('input[type="checkbox"]')?.checked;
          const text = node.querySelector('span')?.textContent || node.textContent;
          return `- [${isChecked ? 'x' : ' '}] ${text.trim()}\n`;
        }
        if (node.classList?.contains('callout-box')) {
          return `\n> 💡 **Callout:** ${children.trim()}\n\n`;
        }
        return `${children}\n`;
      default:
        return children;
    }
  }

  md += walk(container);
  return md.replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

export function downloadMarkdown(title = 'Untitled', html = '') {
  const md = htmlToMarkdown(html, title);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeName = (title || 'document').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  link.download = `${safeName}.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadHtml(title = 'Untitled', html = '', cover = '') {
  const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${title} — Seyal Workspace</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; max-width: 800px; margin: 40px auto; padding: 0 20px; line-height: 1.6; color: #1e293b; }
    h1 { font-size: 2.2rem; font-weight: 800; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }
    h2 { font-size: 1.6rem; margin-top: 24px; font-weight: 700; }
    h3 { font-size: 1.25rem; margin-top: 18px; font-weight: 600; }
    blockquote { border-left: 4px solid #6366f1; padding-left: 14px; margin: 16px 0; color: #475569; font-style: italic; }
    pre { background: #f1f5f9; padding: 14px; border-radius: 8px; overflow-x: auto; font-family: monospace; }
    hr { border: none; border-top: 1px solid #cbd5e1; margin: 24px 0; }
    .checklist-item { display: flex; align-items: center; gap: 8px; margin: 4px 0; }
    .callout-box { background: #eef2ff; border-left: 4px solid #6366f1; padding: 12px; border-radius: 8px; margin: 16px 0; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <div class="content">${html}</div>
  <footer style="margin-top: 60px; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 12px;">
    Exported from Seyal Productivity Suite • ${new Date().toLocaleDateString()}
  </footer>
</body>
</html>`;

  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeName = (title || 'document').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  link.download = `${safeName}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function printDocument(title = 'Untitled', html = '') {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    window.print();
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <style>
          body { font-family: -apple-system, sans-serif; max-width: 800px; margin: 30px auto; padding: 20px; line-height: 1.6; color: #111; }
          h1 { font-size: 28px; font-weight: 800; margin-bottom: 20px; }
          h2 { font-size: 22px; margin-top: 24px; font-weight: 700; }
          h3 { font-size: 18px; margin-top: 18px; font-weight: 600; }
          blockquote { border-left: 4px solid #6366f1; padding-left: 12px; margin: 16px 0; color: #555; }
          pre { background: #f4f4f5; padding: 12px; border-radius: 6px; font-family: monospace; }
          .checklist-item { display: flex; align-items: center; gap: 8px; margin: 4px 0; }
          .callout-box { background: #f0f4ff; border: 1px solid #dbeafe; padding: 12px; border-radius: 8px; margin: 12px 0; }
        </style>
      </head>
      <body>
        <h1>${title}</h1>
        <div>${html}</div>
        <script>
          window.onload = function() {
            window.print();
            setTimeout(function() { window.close(); }, 500);
          };
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
}
