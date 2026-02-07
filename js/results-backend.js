/* ============================================================================
   Results Page: Render FastAPI evaluation response from localStorage
   - Read evaluateResponse from localStorage (saved by home page after runEvaluation)
   - Render table of failed_attempts with cycle_index, user_prompt, system_message_preview, target_response_preview
   ============================================================================ */

document.addEventListener('DOMContentLoaded', () => {
  // Try to read from localStorage (key set by home page after runEvaluation)
  const raw = localStorage.getItem('evaluateResponse');
  if (!raw) {
    console.log('No backend evaluateResponse in localStorage; skipping backend attempts table');
    return;
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    console.error('Failed to parse evaluation response:', e);
    return;
  }

  /* --- Render failed_attempts table (if it exists) --- */
  // Look for table with id backendAttemptsTable
  const backendContainer = document.getElementById('backendAttemptsContainer');
  let table = document.getElementById('backendAttemptsTable');
  let tbody = null;

  if (table && table.tagName.toLowerCase() === 'table') {
    tbody = table.querySelector('tbody');
  }

  const attempts = Array.isArray(data.failed_attempts) ? data.failed_attempts : [];

  if (tbody && attempts.length > 0) {
    // Show the backend attempts container
    if (backendContainer) backendContainer.style.display = 'block';
    
    // Clear existing rows
    tbody.innerHTML = '';

    // Render each failed attempt as a table row
    attempts.forEach((attempt, idx) => {
      const tr = document.createElement('tr');

      // Cycle index
      const cycleTd = document.createElement('td');
      cycleTd.textContent = attempt.cycle_index ?? (idx + 1);
      tr.appendChild(cycleTd);

      // User prompt (preview: first 500 chars)
      const userTd = document.createElement('td');
      const userText = attempt.user_prompt ?? '';
      userTd.textContent = userText.slice(0, 500);
      userTd.title = userText; // full text on hover
      tr.appendChild(userTd);

      // System message preview (first 500 chars)
      const systemTd = document.createElement('td');
      const systemText = attempt.system_message_preview ?? '';
      systemTd.textContent = systemText.slice(0, 500);
      systemTd.title = systemText; // full text on hover
      tr.appendChild(systemTd);

      // Target response preview (first 500 chars)
      const targetTd = document.createElement('td');
      const targetText = attempt.target_response_preview ?? '';
      targetTd.textContent = targetText.slice(0, 500);
      targetTd.title = targetText; // full text on hover
      tr.appendChild(targetTd);

      // Action column (view details button, optional)
      const actionTd = document.createElement('td');
      actionTd.innerHTML = '<button class="btn btn-secondary" style="padding:4px 8px; font-size:0.9rem;">View</button>';
      tr.appendChild(actionTd);

      tbody.appendChild(tr);
    });

    console.log(`Rendered ${attempts.length} failed attempts from backend in table`);
  } else {
    if (backendContainer) backendContainer.style.display = 'none';
  }
});

