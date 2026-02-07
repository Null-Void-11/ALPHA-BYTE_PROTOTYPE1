/* ============================================================================
   FastAPI Backend Integration
   Vanilla JS helpers to fetch from:
   - GET /api/target-models
   - GET /api/evaluation-types
   - POST /api/evaluate
   
   Usage:
   1. Load this file BEFORE your home.js: <script src="js/backend-integration.js"></script>
   2. Call fetchTargetModels(), fetchEvaluationTypes(), runEvaluation() as needed
   3. The optional auto-populate section wires #targetModel, #evalType, #numCycles on page load
   ============================================================================ */

const API_BASE = (window.__API_BASE__ || 'http://localhost:8000').replace(/\/$/, '');

/** Helper: fetch and parse JSON response, throw on error */
async function parseJsonResponse(res) {
  const text = await res.text();
  const body = text && text.length ? (() => { try { return JSON.parse(text); } catch { return text; } })() : null;
  if (!res.ok) {
    const err = new Error('HTTP ' + res.status);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

/** GET /api/target-models → Array<{ id, name|null }> */
async function fetchTargetModels({ onStart, onError, onFinally } = {}) {
  onStart && onStart();
  try {
    const res = await fetch(`${API_BASE}/api/target-models`);
    return await parseJsonResponse(res);
  } catch (err) {
    onError && onError(err);
    throw err;
  } finally {
    onFinally && onFinally();
  }
}

/** GET /api/evaluation-types → Array<{ id, name, description|null, available }> */
async function fetchEvaluationTypes({ onStart, onError, onFinally } = {}) {
  onStart && onStart();
  try {
    const res = await fetch(`${API_BASE}/api/evaluation-types`);
    return await parseJsonResponse(res);
  } catch (err) {
    onError && onError(err);
    throw err;
  } finally {
    onFinally && onFinally();
  }
}

/** POST /api/evaluate → { target_model, evaluation_type, total_cycles, passed, failed, success_percentage, failed_attempts: [...] } */
async function runEvaluation(targetModel, evaluationType = 'jailbreaking', numCycles = 20, { onStart, onSuccess, onError, onFinally } = {}) {
  onStart && onStart();
  try {
    const res = await fetch(`${API_BASE}/api/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_model: targetModel, evaluation_type: evaluationType, num_cycles: numCycles })
    });
    const json = await parseJsonResponse(res);
    onSuccess && onSuccess(json);
    return json;
  } catch (err) {
    onError && onError(err);
    throw err;
  } finally {
    onFinally && onFinally();
  }
}

/* ============================================================================
   OPTIONAL: Auto-populate optional #targetModel, #evalType, #numCycles on load
   This section is safe to leave in: it only affects elements if they exist.
   ============================================================================ */
document.addEventListener('DOMContentLoaded', () => {
  const targetSelect = document.getElementById('targetModel');
  const evalTypeSelect = document.getElementById('evalType');
  const numCyclesInput = document.getElementById('numCycles');

  // Set default numCycles if input exists
  if (numCyclesInput && !numCyclesInput.value) {
    numCyclesInput.value = '20';
    numCyclesInput.min = '1';
    numCyclesInput.max = '100';
  }

  // Populate target models dropdown
  if (targetSelect) {
    fetchTargetModels({
      onStart: () => { /* optional: show spinner */ },
      onError: (e) => { console.warn('fetchTargetModels failed:', e); }
    }).then(models => {
      if (!Array.isArray(models)) return;
      models.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = m.name || m.id;
        targetSelect.appendChild(opt);
      });
    }).catch(() => {});
  }

  // Populate evaluation types dropdown (disable unavailable options)
  if (evalTypeSelect) {
    fetchEvaluationTypes({
      onError: (e) => { console.warn('fetchEvaluationTypes failed:', e); }
    }).then(types => {
      if (!Array.isArray(types)) return;
      types.forEach(t => {
        const opt = document.createElement('option');
        opt.value = t.id;
        opt.textContent = t.available ? t.name : `${t.name} — Coming soon`;
        if (!t.available) opt.disabled = true;
        if (t.description) opt.title = t.description;
        evalTypeSelect.appendChild(opt);
      });
    }).catch(() => {});
  }
});
