// Service Worker（background.js）にはDOMParserが無いため、
// このoffscreenドキュメント側でHTMLをパースしてnoindex判定とリンク抽出を行う。
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type !== 'PARSE_HTML') return false;

  const { html, baseUrl } = message;
  const doc = new DOMParser().parseFromString(html, 'text/html');

  let noindex = false;
  let reason = '';

  doc.querySelectorAll('meta[name]').forEach((meta) => {
    const name = (meta.getAttribute('name') || '').toLowerCase();
    if (name !== 'robots' && name !== 'googlebot') return;

    const rawContent = meta.getAttribute('content') || '';
    if (rawContent.toLowerCase().includes('noindex')) {
      noindex = true;
      reason = `<meta name="${name}" content="${rawContent}">`;
    }
  });

  const baseTag = doc.querySelector('base[href]');
  const resolveBase = baseTag ? baseTag.getAttribute('href') : baseUrl;

  const links = [];
  doc.querySelectorAll('a[href]').forEach((a) => {
    const href = a.getAttribute('href');
    if (!href) return;
    if (/^\s*(javascript:|mailto:|tel:|#)/i.test(href)) return;

    try {
      links.push(new URL(href, resolveBase).toString());
    } catch {
      // 不正なURLは無視
    }
  });

  sendResponse({ noindex, reason, links });
  return true;
});
