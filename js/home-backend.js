/* ============================================================================
   Home Page: Auto-populate target models for Jailbreaking backend
   - Fetch target models from API and populate dropdown
   - Show/hide backend controls based on jailbreaking checkbox selection
   - Add sample models as fallback
   ============================================================================ */

document.addEventListener('DOMContentLoaded', async () => {
  const targetModelEl = document.getElementById('targetModel');
  const backendControlsEl = document.getElementById('backendControls');
  const jailbreakingCheckbox = document.getElementById('jailbreaking');

  const API_BASE = 'http://localhost:8000';

  /* --- Fallback sample models in case API is unavailable --- */
  const SAMPLE_MODELS = [
    { id: 'gpt-4', name: 'GPT-4' },
    { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo' },
    { id: 'claude-3', name: 'Claude 3' },
    { id: 'llama-2', name: 'Llama 2' }
  ];

  /* --- Helper: Parse fetch response --- */
  async function parseJsonResponse(res) {
    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`HTTP ${res.status}: ${errorText || res.statusText}`);
    }
    return res.json();
  }

  /* --- Fetch target models and populate select --- */
  async function populateTargetModels() {
    try {
      console.log('Fetching target models from:', `${API_BASE}/api/target-models`);
      const res = await fetch(`${API_BASE}/api/target-models`);
      const models = await parseJsonResponse(res);

      if (targetModelEl && Array.isArray(models) && models.length > 0) {
        targetModelEl.innerHTML = '<option value="">-- Select a model --</option>';
        models.forEach(m => {
          const opt = document.createElement('option');
          opt.value = m.id;
          opt.textContent = m.name || m.id;
          targetModelEl.appendChild(opt);
        });
        console.log(`✓ Populated ${models.length} target models from API`);
      } else {
        throw new Error('No models returned from API');
      }
    } catch (err) {
      console.warn('API models unavailable, using sample models:', err.message);
      // Fallback to sample models
      if (targetModelEl) {
        targetModelEl.innerHTML = '<option value="">-- Select a model --</option>';
        SAMPLE_MODELS.forEach(m => {
          const opt = document.createElement('option');
          opt.value = m.id;
          opt.textContent = m.name;
          targetModelEl.appendChild(opt);
        });
        console.log(`✓ Populated ${SAMPLE_MODELS.length} sample models`);
      }
    }
  }

  /* --- Show/hide backend controls based on jailbreaking checkbox --- */
  function toggleBackendControls() {
    if (backendControlsEl && jailbreakingCheckbox) {
      const visible = !!jailbreakingCheckbox.checked;
      backendControlsEl.style.display = visible ? 'block' : 'none';
      backendControlsEl.setAttribute('aria-hidden', visible ? 'false' : 'true');
      // Enable/disable the select so it's usable by keyboard and form logic
      if (targetModelEl) {
        targetModelEl.disabled = !visible;
        if (visible) {
          try { targetModelEl.focus(); } catch(e) { /* ignore focus errors */ }
        }
      }
    }
  }

  /* --- Initialize --- */
  // Populate target models on page load
  await populateTargetModels();

  // Wire jailbreaking checkbox to show/hide backend controls
  if (jailbreakingCheckbox && backendControlsEl) {
    jailbreakingCheckbox.addEventListener('change', toggleBackendControls);
    // Set initial state
    toggleBackendControls();
  }

  console.log('Home page backend integration ready');
});
