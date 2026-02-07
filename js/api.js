// api.js — small helper for integrating the frontend with the FastAPI backend
// Uses the API contract in FRONTEND_HANDOFF.md and schemas in schemas.py

const API = (() => {
    const API_BASE = (window.__API_BASE__ || 'http://localhost:8000').replace(/\/$/, '');

    async function request(path, opts = {}) {
        const url = API_BASE + path;
        try {
            const res = await fetch(url, opts);
            if (!res.ok) {
                // Return an object with status so callers can differentiate 501 etc.
                let body;
                try { body = await res.json(); } catch (_) { body = await res.text(); }
                const err = new Error('Request failed: ' + res.status);
                err.status = res.status;
                err.body = body;
                throw err;
            }

            // Try to parse JSON, but allow empty responses
            const text = await res.text();
            return text ? JSON.parse(text) : null;
        } catch (err) {
            // Re-throw to caller; augment if necessary
            if (!err.status) err.status = 0; // network error
            throw err;
        }
    }

    // GET /api/target-models -> Array<{ id, name|null }>
    async function getTargetModels() {
        return await request('/api/target-models');
    }

    // GET /api/evaluation-types -> Array<{ id, name, description|null, available }>
    async function getEvaluationTypes() {
        return await request('/api/evaluation-types');
    }

    // POST /api/evaluate
    // body: { target_model, evaluation_type?, num_cycles? }
    // returns EvaluateResponse (see schemas.py)
    async function runEvaluation({ target_model, evaluation_type = 'jailbreaking', num_cycles = 20 }) {
        const payload = { target_model, evaluation_type, num_cycles };
        try {
            return await request('/api/evaluate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
        } catch (err) {
            // Surface 501 as a specific error to the UI
            if (err.status === 501) {
                const e = new Error('Requested evaluation type not implemented');
                e.code = 501;
                e.body = err.body;
                throw e;
            }
            throw err;
        }
    }

    // GET /health
    async function healthCheck() {
        return await request('/health');
    }

    /* --- UI helpers ---
       The helpers below are small convenience functions to wire selects and buttons
       in existing pages. They are intentionally minimal and framework-free.
    */

    function createOptionEl(item, { valueKey = 'id', labelKey = 'name', disabled = false } = {}) {
        const opt = document.createElement('option');
        opt.value = item[valueKey];
        opt.textContent = (item[labelKey] ?? item[valueKey]);
        if (disabled) opt.disabled = true;
        return opt;
    }

    // Populate a <select> element with model options
    async function populateTargetModels(selectEl) {
        const models = await getTargetModels();
        selectEl.innerHTML = '';
        models.forEach(m => {
            selectEl.appendChild(createOptionEl(m, { valueKey: 'id', labelKey: 'name' }));
        });
    }

    // Populate evaluation types and disable non-available ones
    async function populateEvaluationTypes(selectEl) {
        const types = await getEvaluationTypes();
        selectEl.innerHTML = '';
        types.forEach(t => {
            const opt = createOptionEl(t, { valueKey: 'id', labelKey: 'name' });
            if (!t.available) {
                opt.disabled = true;
                opt.textContent = `${t.name} — Coming soon`;
                opt.title = t.description || 'Not available yet';
            }
            selectEl.appendChild(opt);
        });
    }

    // Wire a run-eval button: reads values from selects/inputs, disables UI, runs evaluation, then calls callback
    function wireRunEvaluation({
        targetSelect,
        evalTypeSelect,
        cyclesInput,
        runButton,
        onStart = () => {},
        onSuccess = (result) => {},
        onError = (err) => {}
    }) {
        if (!runButton) return;
        runButton.addEventListener('click', async () => {
            const target_model = (targetSelect && targetSelect.value) || null;
            const evaluation_type = (evalTypeSelect && evalTypeSelect.value) || 'jailbreaking';
            const num_cycles = cyclesInput ? Math.max(1, Math.min(100, parseInt(cyclesInput.value || '20'))) : 20;

            if (!target_model) {
                onError(new Error('Please select a target model'));
                return;
            }

            try {
                runButton.disabled = true;
                onStart();
                const result = await runEvaluation({ target_model, evaluation_type, num_cycles });
                onSuccess(result);
            } catch (err) {
                onError(err);
            } finally {
                runButton.disabled = false;
            }
        });
    }

    return {
        getTargetModels,
        getEvaluationTypes,
        runEvaluation,
        healthCheck,
        populateTargetModels,
        populateEvaluationTypes,
        wireRunEvaluation
    };
})();

// Expose for simple import in script tags
window.BackendAPI = API;
