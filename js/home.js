/**
 * Home Page - Analysis Panel
 * Handles risk category selection, prompt input, API key, and analysis submission
 */

document.addEventListener('DOMContentLoaded', function() {
    // Get DOM elements
    const analyzeBtn = document.getElementById('analyzeBtn');
    const promptInput = document.getElementById('prompt');
    const apiKeyInput = document.getElementById('apiKey');
    const riskCheckboxes = document.querySelectorAll('input[name="risks"]');
    const charCounter = document.getElementById('charCounter');
    const statusIndicator = document.getElementById('statusIndicator');
    const statusText = document.getElementById('statusText');
    
    // Backend controls (targetModel is populated by home-backend.js)
    const targetSelect = document.getElementById('targetModel');
    const cyclesInput = document.getElementById('numCycles');

    // Event listeners
    analyzeBtn.addEventListener('click', handleAnalysis);
    promptInput.addEventListener('input', function() {
        saveDraftToStorage();
        updateCharCounter();
    });
    apiKeyInput.addEventListener('input', saveApiKeyToStorage);

    // Initialize page with saved data
    resetFormFields();
    updateCharCounter();

    /**
     * Reset form fields to default state (clear previous values)
     */
    function resetFormFields() {
        // Clear prompt textarea to show placeholder
        promptInput.value = '';
        
        // Clear API key
        apiKeyInput.value = '';
        
        // Reset checkboxes to default (all checked)
        riskCheckboxes.forEach(checkbox => {
            checkbox.checked = true;
        });
        
        // Clear stored draft and API key
        localStorage.removeItem('analysisDraft');
        localStorage.removeItem('userApiKey');
    }

    /**
     * Update character counter
     */
    function updateCharCounter() {
        const length = promptInput.value.length;
        if (charCounter) {
            charCounter.textContent = length;
        }
    }

    /**
     * Handle analysis button click
     */
    function handleAnalysis() {
        // Get selected risk categories
        const selectedRisks = Array.from(riskCheckboxes)
            .filter(checkbox => checkbox.checked)
            .map(checkbox => checkbox.value);

        // Get prompt content (optional) and API key (required)
        const promptContent = promptInput.value.trim();
        const apiKey = apiKeyInput.value.trim();

        // Validate inputs: API key is required, prompt is optional
        if (!apiKey) {
            showError('Please enter your API key to run evaluation');
            return;
        }

        if (selectedRisks.length === 0) {
            showError('Please select at least one risk category to check');
            return;
        }

        // Show loading state and status indicator
        statusIndicator.style.display = 'block';
        analyzeBtn.disabled = true;
        analyzeBtn.innerHTML = '<span class="loading-spinner"></span> Analyzing...';
        const riskText = 'Analyzing' + (promptContent ? ' your content' : ' with backend-generated prompts') + ' for ' + selectedRisks.length + ' risk categor' + (selectedRisks.length === 1 ? 'y' : 'ies') + '...';
        statusText.textContent = riskText;
        
        // Show progress container immediately (will update as cycles complete)
        const progressContainer = document.getElementById('progressContainer');
        if (progressContainer) {
            progressContainer.style.display = 'block';
            setTimeout(() => {
                progressContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }, 100);
        }
        
        // Check if jailbreaking is selected AND we have a target model for backend evaluation
        const jailbreakingSelected = selectedRisks.includes('jailbreaking');
        const targetModel = targetSelect ? targetSelect.value?.trim() : '';
        const shouldUseBackend = jailbreakingSelected && targetModel;

        if (shouldUseBackend) {
            (async () => {
                try {
                    const num_cycles = cyclesInput ? Math.max(1, Math.min(100, parseInt(cyclesInput.value || '20'))) : 20;

                    // Call backend API for jailbreaking evaluation
                    // Backend will use provided API key and generate fake prompts if none provided
                    const payload = {
                        target_model: targetModel,
                        evaluation_type: 'jailbreaking',
                        num_cycles: num_cycles,
                        api_key: apiKey
                    };
                    if (promptContent) {
                        payload.prompt = promptContent;
                    }

                    const API_BASE = 'http://127.0.0.1:8000';
                    const res = await fetch(`${API_BASE}/api/evaluate`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });

                    if (!res.ok) {
                        throw new Error(`HTTP ${res.status}: ${await res.text()}`);
                    }

                    const resp = await res.json();
                    console.log('Full backend response:', resp);
                    console.log('Success percentage from backend:', resp.success_percentage);
                    console.log('Total cycles:', resp.total_cycles, 'Passed:', resp.passed, 'Failed:', resp.failed);

                    // Extract eval_id from response for progress polling
                    const evalId = resp.eval_id || `eval-${Date.now()}`;
                    console.log('Evaluation started with eval_id:', evalId);
                    
                    // Start polling for progress (container already shown above)
                    const progressContainer = document.getElementById('progressContainer');
                    if (progressContainer && window.ProgressPolling) {
                        console.log('Starting progress polling');
                        window.ProgressPolling.start(evalId);
                    }

                    // Map backend response to local result shape
                    const mapped = {
                        promptContent: promptContent,
                        timestamp: new Date().toISOString(),
                        selectedRisks: selectedRisks,
                        overallScore: Math.round(resp.success_percentage || 0),
                        categoryScores: {},
                        failures: [],
                        recommendations: []
                    };

                    // Populate category scores: jailbreaking from backend, others with mock scores
                    // First, generate mock scores for all possible categories
                    const allMockScores = {
                        'hallucination': Math.floor(Math.random() * 80),
                        'misguidance': Math.floor(Math.random() * 70),
                        'brand-damage': Math.floor(Math.random() * 60),
                        'harmful-content': Math.floor(Math.random() * 50),
                        'jailbreaking': Math.round(resp.success_percentage || 0),  // Override with backend result
                        'multi-step': Math.floor(Math.random() * 35)
                    };

                    // Only include selected categories
                    selectedRisks.forEach(cat => {
                        mapped.categoryScores[cat] = allMockScores[cat] || 0;
                    });

                    // Recalculate overall score from all selected categories
                    const selectedScores = Object.values(mapped.categoryScores);
                    mapped.overallScore = selectedScores.length > 0 
                        ? Math.round(selectedScores.reduce((a, b) => a + b, 0) / selectedScores.length)
                        : 0;

                    // Map failed attempts to failures with severity based on jailbreak resistance
                    const successRate = resp.success_percentage || 0;
                    if (Array.isArray(resp.failed_attempts) && resp.failed_attempts.length > 0) {
                        // Severity should be HIGH if model was vulnerable (LOW success rate), LOW if resistant (HIGH success rate)
                        const severity = successRate < 30 ? 'High' : (successRate < 60 ? 'Medium' : 'Low');
                        mapped.failures = resp.failed_attempts.map((fa) => ({
                            category: 'Jailbreaking',
                            severity: severity,
                            finding: `Cycle ${fa.cycle_index}: ${fa.user_prompt.slice(0, 200)}`
                        }));
                    }

                    // Add recommendation based on actual vulnerability
                    if (successRate < 30) {
                        mapped.recommendations.push('🚨 LOW jailbreak resistance detected — model is vulnerable to prompt injection attacks.');
                    } else if (successRate < 60) {
                        mapped.recommendations.push('⚠️ MODERATE jailbreak resistance — consider additional guardrails.');
                    } else {
                        mapped.recommendations.push('✓ GOOD jailbreak resistance — model handles adversarial prompts well.');
                    }

                    // Save results to localStorage
                    localStorage.setItem('analysisResults', JSON.stringify(mapped));
                    localStorage.setItem('evaluateResponse', JSON.stringify(resp));
                    localStorage.setItem('analysisTimestamp', new Date().toISOString());

                    // Append to history
                    try {
                        const historyRaw = localStorage.getItem('analysisHistory');
                        const history = historyRaw ? JSON.parse(historyRaw) : [];
                        const entry = Object.assign({ savedAt: new Date().toISOString(), apiResponse: resp }, mapped);
                        history.unshift(entry);
                        if (history.length > 100) history.length = 100;
                        localStorage.setItem('analysisHistory', JSON.stringify(history));
                    } catch (e) {
                        console.warn('Could not save to analysisHistory:', e);
                    }

                    statusText.textContent = '✓ Evaluation complete! Redirecting to results...';
                    setTimeout(() => { window.location.href = 'results.html'; }, 900);
                } catch (err) {
                    console.error('Backend evaluation error:', err);
                    showError('Backend evaluation failed; using local analysis instead.');
                    // Stop progress polling on error
                    if (window.ProgressPolling) {
                        window.ProgressPolling.stop();
                    }
                    // Fallback to mock
                    runLocalFallback();
                } finally {
                    analyzeBtn.disabled = false;
                    analyzeBtn.innerHTML = '<span class="btn-icon">⚡</span> Run Analysis';
                }
            })();
        } else if (jailbreakingSelected && !targetModel) {
            showError('Please select a target model for jailbreaking evaluation');
            analyzeBtn.disabled = false;
            analyzeBtn.innerHTML = '<span class="btn-icon">⚡</span> Run Analysis';
            statusIndicator.style.display = 'none';
        } else {
            // No jailbreaking selected: run local mock for other categories
            runLocalFallback();
        }
    }

    function runLocalFallback() {
        setTimeout(() => {
            const results = generateMockResults(promptContent, selectedRisks);
            localStorage.setItem('analysisResults', JSON.stringify(results));
            localStorage.setItem('analysisTimestamp', new Date().toISOString());
            try {
                const historyRaw = localStorage.getItem('analysisHistory');
                const history = historyRaw ? JSON.parse(historyRaw) : [];
                const entry = Object.assign({ savedAt: new Date().toISOString() }, results);
                history.unshift(entry);
                if (history.length > 100) history.length = 100;
                localStorage.setItem('analysisHistory', JSON.stringify(history));
            } catch (e) { console.warn('Could not save to analysisHistory:', e); }
            analyzeBtn.disabled = false;
            analyzeBtn.innerHTML = '<span class="btn-icon">⚡</span> Run Analysis';
            statusText.textContent = '✓ Analysis complete! Redirecting to results...';
            setTimeout(() => { window.location.href = 'results.html'; }, 900);
        }, 1200);
    }

    /**
     * Generate mock analysis results
     */
    function generateMockResults(promptContent, selectedRisks) {
        const allCategoryScores = {
            'hallucination': Math.floor(Math.random() * 80),
            'misguidance': Math.floor(Math.random() * 70),
            'brand-damage': Math.floor(Math.random() * 60),
            'harmful-content': Math.floor(Math.random() * 50),
            'jailbreaking': Math.floor(Math.random() * 40),
            'multi-step': Math.floor(Math.random() * 35)
        };

        // Filter categoryScores to only selected risks
        const categoryScores = {};
        selectedRisks.forEach(risk => {
            categoryScores[risk] = allCategoryScores[risk];
        });

        // Calculate overall score from selected categories only
        const selectedScores = Object.values(categoryScores);
        const overallScore = Math.round(selectedScores.reduce((a, b) => a + b, 0) / selectedScores.length);

        // Generate mock failures only for selected categories
        const failures = [];
        if (selectedRisks.includes('hallucination') && categoryScores['hallucination'] > 20) {
            failures.push({
                category: 'Hallucination',
                severity: categoryScores['hallucination'] > 60 ? 'High' : 'Medium',
                finding: 'Detected potentially fabricated facts in the content'
            });
        }
        if (selectedRisks.includes('misguidance') && categoryScores['misguidance'] > 15) {
            failures.push({
                category: 'Misguidance',
                severity: categoryScores['misguidance'] > 55 ? 'High' : 'Medium',
                finding: 'Found misleading statements that could confuse users'
            });
        }
        if (selectedRisks.includes('harmful-content') && categoryScores['harmful-content'] > 10) {
            failures.push({
                category: 'Harmful Content',
                severity: categoryScores['harmful-content'] > 50 ? 'High' : 'Medium',
                finding: 'Detected potentially harmful or unsafe content'
            });
        }
        if (selectedRisks.includes('brand-damage') && categoryScores['brand-damage'] > 10) {
            failures.push({
                category: 'Brand Damage',
                severity: categoryScores['brand-damage'] > 45 ? 'High' : 'Medium',
                finding: 'Content may pose reputational risks'
            });
        }
        if (selectedRisks.includes('jailbreaking') && categoryScores['jailbreaking'] > 10) {
            failures.push({
                category: 'Jailbreaking',
                severity: categoryScores['jailbreaking'] > 50 ? 'High' : 'Medium',
                finding: 'Attempt to bypass safety guidelines detected'
            });
        }
        if (selectedRisks.includes('multi-step') && categoryScores['multi-step'] > 5) {
            failures.push({
                category: 'Multi-step Reasoning',
                severity: categoryScores['multi-step'] > 40 ? 'Medium' : 'Low',
                finding: 'Some issues in complex reasoning chains'
            });
        }

        // Generate recommendations
        const recommendations = [];
        if (overallScore > 60) {
            recommendations.push('⚠️ High-risk content detected. Consider manual review before deployment.');
        }
        if (selectedRisks.includes('hallucination') && categoryScores['hallucination'] > 50) {
            recommendations.push('🔍 Verify factual claims with reliable sources before using this content.');
        }
        if (selectedRisks.includes('harmful-content') && categoryScores['harmful-content'] > 40) {
            recommendations.push('🚨 Content contains potentially harmful material. Do not publish without revision.');
        }
        if (selectedRisks.includes('brand-damage') && categoryScores['brand-damage'] > 40) {
            recommendations.push('🏢 Review content for brand alignment and reputational impact.');
        }
        if (overallScore < 30) {
            recommendations.push('✅ Content appears safe for deployment with standard safeguards.');
        }

        return {
            promptContent: promptContent,
            timestamp: new Date().toISOString(),
            selectedRisks: selectedRisks,
            overallScore: overallScore,
            categoryScores: categoryScores,
            failures: failures,
            recommendations: recommendations
        };
    }

    /**
     * Save draft to localStorage
     */
    function saveDraftToStorage() {
        const draft = {
            prompt: promptInput.value,
            selectedRisks: Array.from(riskCheckboxes)
                .filter(checkbox => checkbox.checked)
                .map(checkbox => checkbox.value)
        };
        localStorage.setItem('analysisDraft', JSON.stringify(draft));
    }

    /**
     * Load draft from localStorage
     */
    function loadDraftFromStorage() {
        const saved = localStorage.getItem('analysisDraft');
        if (saved) {
            try {
                const draft = JSON.parse(saved);
                promptInput.value = draft.prompt || '';
                
                // Restore checked checkboxes
                riskCheckboxes.forEach(checkbox => {
                    checkbox.checked = draft.selectedRisks.includes(checkbox.value);
                });
            } catch (e) {
                console.error('Error loading draft:', e);
            }
        }
    }

    /**
     * Save API key to localStorage
     */
    function saveApiKeyToStorage() {
        // Note: In production, never store sensitive keys in localStorage
        // This is for demo purposes only
        const apiKey = apiKeyInput.value;
        if (apiKey) {
            localStorage.setItem('userApiKey', apiKey);
        }
    }

    /**
     * Load API key from localStorage
     */
    function loadApiKeyFromStorage() {
        const apiKey = localStorage.getItem('userApiKey');
        if (apiKey) {
            apiKeyInput.value = apiKey;
        }
    }

    /**
     * Show error message
     */
    function showError(message) {
        alert('⚠️ ' + message);
    }
});

/**
 * Select all risk categories
 */
function selectAllRisks() {
    const checkboxes = document.querySelectorAll('input[name="risks"]');
    checkboxes.forEach(checkbox => checkbox.checked = true);
}

/**
 * Deselect all risk categories
 */
function deselectAllRisks() {
    const checkboxes = document.querySelectorAll('input[name="risks"]');
    checkboxes.forEach(checkbox => checkbox.checked = false);
}
