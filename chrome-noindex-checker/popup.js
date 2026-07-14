const urlInput = document.getElementById('urlInput');
const depthInput = document.getElementById('depthInput');
const maxPagesInput = document.getElementById('maxPagesInput');
const startBtn = document.getElementById('startBtn');
const statusEl = document.getElementById('status');
const summaryEl = document.getElementById('summary');
const resultsBody = document.getElementById('resultsBody');

const resultsMap = new Map();

function judgmentLabel(result) {
  if (result.status === 'fetch_error') return '取得失敗';
  if (result.status === 'http_error') return `HTTPエラー (${result.httpStatus})`;
  if (result.status === 'skipped_non_html') return 'HTML以外';
  return result.noindex ? 'noindexあり' : 'noindexなし';
}

function renderAll() {
  resultsBody.innerHTML = '';
  let noindexCount = 0;
  let errorCount = 0;

  for (const result of resultsMap.values()) {
    if (result.noindex) noindexCount++;
    if (result.status !== 'ok') errorCount++;

    const tr = document.createElement('tr');
    if (result.noindex) {
      tr.className = 'row-noindex';
    } else if (result.status !== 'ok') {
      tr.className = 'row-error';
    }

    const urlTd = document.createElement('td');
    const a = document.createElement('a');
    a.href = result.url;
    a.textContent = result.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    urlTd.appendChild(a);

    const depthTd = document.createElement('td');
    depthTd.textContent = String(result.depth);

    const judgeTd = document.createElement('td');
    judgeTd.textContent = judgmentLabel(result);

    const reasonTd = document.createElement('td');
    reasonTd.textContent = result.reason || '';

    tr.append(urlTd, depthTd, judgeTd, reasonTd);
    resultsBody.appendChild(tr);
  }

  summaryEl.textContent = `合計 ${resultsMap.size} ページ / noindex: ${noindexCount} 件 / エラー: ${errorCount} 件`;
}

function addResult(result) {
  resultsMap.set(result.url, result);
  renderAll();
}

function setRunningUI(isRunning) {
  startBtn.disabled = isRunning;
  startBtn.textContent = isRunning ? 'チェック中...' : 'チェック開始';
}

startBtn.addEventListener('click', () => {
  const url = urlInput.value.trim();
  if (!url) {
    statusEl.textContent = 'URLを入力してください。';
    return;
  }

  resultsMap.clear();
  renderAll();
  statusEl.textContent = '開始しています...';
  setRunningUI(true);

  chrome.runtime.sendMessage({
    type: 'START_CRAWL',
    url,
    maxDepth: parseInt(depthInput.value, 10) || 3,
    maxPages: parseInt(maxPagesInput.value, 10) || 50,
  });
});

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === 'PROGRESS') {
    statusEl.textContent = message.message;
  } else if (message.type === 'RESULT') {
    addResult(message.result);
  } else if (message.type === 'COMPLETE') {
    statusEl.textContent = `完了しました（合計 ${message.results.length} ページをチェックしました）。`;
    setRunningUI(false);
  } else if (message.type === 'ERROR') {
    statusEl.textContent = `エラー: ${message.message}`;
    setRunningUI(false);
  }
});

// ポップアップを開き直したときに、進行中/完了済みのクロール状態を復元する
chrome.runtime.sendMessage({ type: 'GET_STATE' }, (state) => {
  if (!state) return;

  if (state.startUrl) urlInput.value = state.startUrl;
  if (Array.isArray(state.results)) {
    state.results.forEach(addResult);
  }

  if (state.status === 'running') {
    setRunningUI(true);
    statusEl.textContent = `クロール継続中... (${state.visitedCount}件チェック済み)`;
  } else if (state.status === 'done') {
    setRunningUI(false);
    statusEl.textContent = `完了しました（合計 ${state.results.length} ページをチェックしました）。`;
  }
});
