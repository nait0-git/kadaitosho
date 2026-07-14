const OFFSCREEN_PATH = 'offscreen.html';
const CONCURRENCY_LIMIT = 3;

let crawlState = createInitialState();

function createInitialState() {
  return {
    status: 'idle', // idle | running | done | error
    startUrl: '',
    maxDepth: 3,
    maxPages: 50,
    visited: new Set(),
    queued: new Set(),
    results: [],
    queue: [],
    activeCount: 0,
  };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'START_CRAWL') {
    startCrawl(message.url, message.maxDepth, message.maxPages);
    sendResponse({ ok: true });
    return;
  }
  if (message.type === 'GET_STATE') {
    sendResponse(serializeState());
    return;
  }
});

function serializeState() {
  return {
    status: crawlState.status,
    startUrl: crawlState.startUrl,
    results: crawlState.results,
    visitedCount: crawlState.visited.size,
  };
}

function broadcast(message) {
  chrome.runtime.sendMessage(message).catch(() => {
    // ポップアップが閉じている場合はエラーになるが無視してよい
  });
}

function normalizeUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    u.hash = '';
    if (u.pathname.length > 1 && u.pathname.endsWith('/')) {
      u.pathname = u.pathname.slice(0, -1);
    }
    return u.toString();
  } catch {
    return null;
  }
}

async function ensureOffscreenDocument() {
  const existing = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
  });
  if (existing.length > 0) return;

  await chrome.offscreen.createDocument({
    url: OFFSCREEN_PATH,
    reasons: ['DOM_PARSER'],
    justification: 'HTMLをパースしてnoindexタグとリンクを抽出するため',
  });
}

function parseHtmlInOffscreen(html, baseUrl) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'PARSE_HTML', html, baseUrl }, (response) => {
      resolve(response || { noindex: false, reason: '解析失敗', links: [] });
    });
  });
}

async function startCrawl(startUrlRaw, maxDepth, maxPages) {
  const startUrl = normalizeUrl(startUrlRaw);
  if (!startUrl) {
    broadcast({ type: 'ERROR', message: '無効なURLです。http(s)で始まるURLを入力してください。' });
    return;
  }

  crawlState = createInitialState();
  crawlState.status = 'running';
  crawlState.startUrl = startUrl;
  crawlState.maxDepth = Number.isFinite(maxDepth) ? maxDepth : 3;
  crawlState.maxPages = Number.isFinite(maxPages) ? maxPages : 50;
  crawlState.queued.add(startUrl);
  crawlState.queue.push({ url: startUrl, depth: 0 });

  await ensureOffscreenDocument();

  const rootHost = new URL(startUrl).host;
  broadcast({ type: 'PROGRESS', message: `クロールを開始します: ${startUrl}` });

  await runQueue(rootHost);

  crawlState.status = 'done';
  broadcast({ type: 'COMPLETE', results: crawlState.results });
}

async function runQueue(rootHost) {
  const workers = Array.from({ length: CONCURRENCY_LIMIT }, () => worker(rootHost));
  await Promise.all(workers);
}

async function worker(rootHost) {
  for (;;) {
    if (crawlState.visited.size >= crawlState.maxPages) return;

    const item = crawlState.queue.shift();
    if (!item) {
      if (crawlState.activeCount > 0) {
        await new Promise((r) => setTimeout(r, 50));
        continue;
      }
      return;
    }

    if (crawlState.visited.has(item.url)) continue;
    crawlState.visited.add(item.url);
    crawlState.activeCount++;
    try {
      await processUrl(item.url, item.depth, rootHost);
    } finally {
      crawlState.activeCount--;
    }
  }
}

async function processUrl(url, depth, rootHost) {
  broadcast({
    type: 'PROGRESS',
    message: `チェック中 (${crawlState.visited.size}/${crawlState.maxPages}): ${url}`,
  });

  const result = {
    url,
    depth,
    noindex: false,
    reason: '',
    status: 'ok',
    httpStatus: null,
  };

  try {
    const res = await fetch(url, { redirect: 'follow' });
    result.httpStatus = res.status;

    const xRobotsTag = res.headers.get('x-robots-tag') || '';
    if (/noindex/i.test(xRobotsTag)) {
      result.noindex = true;
      result.reason = `X-Robots-Tagヘッダー: ${xRobotsTag}`;
    }

    if (!res.ok) {
      result.status = 'http_error';
      finishResult(result);
      return;
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('html')) {
      result.status = 'skipped_non_html';
      finishResult(result);
      return;
    }

    const html = await res.text();
    const parsed = await parseHtmlInOffscreen(html, res.url || url);

    if (parsed.noindex) {
      result.noindex = true;
      result.reason = result.reason ? `${result.reason} / ${parsed.reason}` : parsed.reason;
    }

    finishResult(result);

    if (depth < crawlState.maxDepth) {
      enqueueLinks(parsed.links, depth, rootHost);
    }
  } catch (err) {
    result.status = 'fetch_error';
    result.reason = err && err.message ? err.message : String(err);
    finishResult(result);
  }
}

function finishResult(result) {
  crawlState.results.push(result);
  broadcast({ type: 'RESULT', result });
}

function enqueueLinks(links, currentDepth, rootHost) {
  for (const link of links) {
    if (crawlState.queued.size >= crawlState.maxPages) break;

    const normalized = normalizeUrl(link);
    if (!normalized) continue;

    let linkHost;
    try {
      linkHost = new URL(normalized).host;
    } catch {
      continue;
    }
    if (linkHost !== rootHost) continue;
    if (crawlState.visited.has(normalized) || crawlState.queued.has(normalized)) continue;

    crawlState.queued.add(normalized);
    crawlState.queue.push({ url: normalized, depth: currentDepth + 1 });
  }
}
