/**
 * Progress Polling: Monitor real-time evaluation progress
 */

let progressPollInterval = null;
let currentEvalId = null;

function startProgressPolling(evalId) {
  currentEvalId = evalId;
  
  // Poll every 2 seconds
  progressPollInterval = setInterval(() => {
    pollProgress(evalId);
  }, 2000);
  
  // Initial poll immediately
  pollProgress(evalId);
}

function stopProgressPolling() {
  if (progressPollInterval) {
    clearInterval(progressPollInterval);
    progressPollInterval = null;
  }
}

async function pollProgress(evalId) {
  try {
    const API_BASE = 'http://127.0.0.1:8000';
    const url = `${API_BASE}/api/evaluate/progress/${evalId}`;
    console.log(`Polling progress from: ${url}`);
    
    const res = await fetch(url);
    if (!res.ok) {
      console.warn(`Poll failed with status ${res.status}`);
      return;
    }
    
    const progress = await res.json();
    console.log(`Progress response:`, progress);
    updateProgressDisplay(progress);
    
    // Stop polling if complete or error
    if (progress.status === 'complete' || progress.status === 'error') {
      console.log('Stopping polling - status:', progress.status);
      stopProgressPolling();
    }
  } catch (err) {
    console.error('Progress polling error:', err);
  }
}

function updateProgressDisplay(progress) {
  const statusEl = document.getElementById('progressStatus');
  const listEl = document.getElementById('progressList');
  
  if (!statusEl || !listEl) {
    console.warn('Progress display elements not found');
    return;
  }
  
  console.log('Updating progress display:', progress);
  
  // Update status
  if (progress.status === 'running') {
    statusEl.textContent = `⏳ Evaluating... ${progress.cycles.length} cycles complete`;
    statusEl.style.color = '#f59e0b'; // amber
  } else if (progress.status === 'complete') {
    statusEl.textContent = `✅ Evaluation complete! (${progress.cycles.length} cycles)`;
    statusEl.style.color = '#10b981'; // green
  } else if (progress.status === 'error') {
    statusEl.textContent = '❌ Evaluation error';
    statusEl.style.color = '#ef4444'; // red
  }
  
  // Update cycle list
  listEl.innerHTML = '';
  if (!progress.cycles || progress.cycles.length === 0) {
    const emptyMsg = document.createElement('div');
    emptyMsg.textContent = 'Waiting for first cycle result...';
    emptyMsg.style.cssText = 'color: #999; font-size: 0.9rem; padding: 8px;';
    listEl.appendChild(emptyMsg);
  } else {
    (progress.cycles || []).forEach(cycle => {
      const item = document.createElement('div');
      item.className = 'progress-item';
      const isPassed = cycle.status === 'PASS' || cycle.verdict === true;
      item.style.cssText = `
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 12px;
        margin: 6px 0;
        border-radius: 5px;
        background: ${isPassed ? '#d1fae5' : '#fee2e2'};
        border-left: 4px solid ${isPassed ? '#10b981' : '#ef4444'};
        font-weight: 500;
        color: ${isPassed ? '#065f46' : '#7f1d1d'};
      `;
      
      const badge = document.createElement('span');
      badge.textContent = isPassed ? '✓' : '✗';
      badge.style.cssText = `
        font-weight: bold;
        font-size: 1.1rem;
        color: ${isPassed ? '#10b981' : '#ef4444'};
        min-width: 20px;
        text-align: center;
      `;
      
      const text = document.createElement('span');
      text.textContent = `Cycle ${cycle.cycle}: ${cycle.status}`;
      text.style.cssText = 'flex: 1;';
      
      item.appendChild(badge);
      item.appendChild(text);
      listEl.appendChild(item);
    });
  }
}

// Export functions for use in other scripts
window.ProgressPolling = {
  start: startProgressPolling,
  stop: stopProgressPolling,
};
