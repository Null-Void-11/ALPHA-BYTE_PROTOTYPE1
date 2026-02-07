// history.js - render analysis history and allow actions

document.addEventListener('DOMContentLoaded', function() {
    const historyList = document.getElementById('historyList');
    const clearBtn = document.getElementById('clearHistoryBtn');

    function loadHistory() {
        try {
            const raw = localStorage.getItem('analysisHistory');
            const hist = raw ? JSON.parse(raw) : [];
            renderHistory(hist);
        } catch (e) {
            historyList.innerHTML = '<p>Error loading history.</p>';
        }
    }

    function renderHistory(hist) {
        if (!hist || hist.length === 0) {
            historyList.innerHTML = '<p>No history found. Run an analysis to populate history.</p>';
            return;
        }

        const html = hist.map((entry, idx) => {
            const ts = new Date(entry.savedAt || entry.timestamp || Date.now()).toLocaleString();
            const score = entry.overallScore || 0;
            const failures = (entry.failures || []).length;
            return `
                <div class="history-item section-card" style="margin-bottom:0.75rem; padding:0.75rem; display:flex; justify-content:space-between; align-items:center;">
                    <div style="flex:1">
                        <div style="font-weight:600; color:var(--text-primary);">Analysis ${idx + 1} <span style="font-weight:400; color:var(--text-secondary);">— ${ts}</span></div>
                        <div style="font-size:0.9rem; color:var(--text-secondary); margin-top:0.35rem">Score: <strong>${score}%</strong> • Issues: <strong>${failures}</strong></div>
                    </div>
                    <div style="display:flex; gap:0.5rem;">
                        <button class="btn btn-secondary" data-action="view" data-idx="${idx}">View</button>
                        <button class="btn btn-primary" data-action="restore" data-idx="${idx}">Load</button>
                        <button class="btn btn-danger" data-action="delete" data-idx="${idx}">Delete</button>
                    </div>
                </div>
            `;
        }).join('');

        historyList.innerHTML = html;

        // wire actions
        historyList.querySelectorAll('button').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const action = btn.getAttribute('data-action');
                const idx = parseInt(btn.getAttribute('data-idx'), 10);
                handleAction(action, idx);
            });
        });
    }

    function handleAction(action, idx) {
        const raw = localStorage.getItem('analysisHistory');
        const hist = raw ? JSON.parse(raw) : [];
        const entry = hist[idx];
        if (!entry) return;

        if (action === 'view') {
            // show a simple modal-like alert with details
            const lines = [];
            lines.push(`Timestamp: ${new Date(entry.savedAt || entry.timestamp).toLocaleString()}`);
            lines.push(`Overall Score: ${entry.overallScore}%`);
            lines.push('\nCategory Scores:');
            Object.entries(entry.categoryScores || {}).forEach(([k,v]) => lines.push(`${k}: ${v}%`));
            lines.push('\nFailures:');
            (entry.failures || []).forEach(f => lines.push(`${f.category} (${f.severity}) — ${f.finding}`));
            alert(lines.join('\n'));
        }

        if (action === 'restore') {
            // write this entry to analysisResults and redirect to results.html
            localStorage.setItem('analysisResults', JSON.stringify(entry));
            localStorage.setItem('analysisTimestamp', new Date().toISOString());
            window.location.href = 'results.html';
        }

        if (action === 'delete') {
            if (!confirm('Delete this history entry?')) return;
            hist.splice(idx, 1);
            localStorage.setItem('analysisHistory', JSON.stringify(hist));
            loadHistory();
        }
    }

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            if (!confirm('Clear entire analysis history?')) return;
            localStorage.removeItem('analysisHistory');
            loadHistory();
        });
    }

    loadHistory();
});
