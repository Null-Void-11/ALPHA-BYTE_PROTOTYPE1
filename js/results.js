/**
 * Results Dashboard - Grafana-inspired Analytics
 * Displays real-time AI reliability assessment with interactive filters and visualizations
 */

document.addEventListener('DOMContentLoaded', function() {
    // =====================
    // DOM Elements
    // =====================
    const emptyState = document.getElementById('emptyState');
    const resultsContent = document.getElementById('resultsContent');
    const failuresBody = document.getElementById('failuresBody');
    const recommendationsList = document.getElementById('recommendationsList');
    const inputPrompt = document.getElementById('inputPrompt');
    const modelOutput = document.getElementById('modelOutput');
    const barChart = document.getElementById('barChart');
    const meterFill = document.getElementById('meterFill');
    // Chart.js instances
    let timelineChartInstance = null;
    let severityChartInstance = null;
    let radarChartInstance = null;
    
    // Filter elements
    const modelSelect = document.getElementById('modelSelect');
    const timeRange = document.getElementById('timeRange');
    const runId = document.getElementById('runId');
    const refreshBtn = document.getElementById('refreshBtn');

    // Download buttons
    const downloadPdfBtn = document.getElementById('downloadPdfBtn');
    const downloadJsonBtn = document.getElementById('downloadJsonBtn');
    const downloadCsvBtn = document.getElementById('downloadCsvBtn');
    const resultSourceEl = document.getElementById('resultSource');
    const backendAttemptsContainer = document.getElementById('backendAttemptsContainer');
    const backendAttemptsTable = document.getElementById('backendAttemptsTable');
    const backendHealthEl = document.getElementById('backendHealth');
    const consolidateCheckbox = document.getElementById('consolidateAttempts');

    // Modal elements
    const modal = document.getElementById('detailModal');
    const modalTitle = document.getElementById('modalTitle');
    const modalContent = document.getElementById('modalContent');
    const modalClose = document.getElementById('modalClose');
    const modalCopy = document.getElementById('modalCopy');

    // =====================
    // Event Listeners
    // =====================
    if (refreshBtn) refreshBtn.addEventListener('click', handleRefresh);
    if (downloadPdfBtn) downloadPdfBtn.addEventListener('click', downloadPDF);
    if (downloadJsonBtn) downloadJsonBtn.addEventListener('click', downloadJSON);
    if (downloadCsvBtn) downloadCsvBtn.addEventListener('click', downloadCSV);

    // Initialize on page load
    loadAndDisplayResults();

    // Wire modal buttons
    if (modalClose) modalClose.addEventListener('click', () => { if (modal) modal.style.display = 'none'; });
    if (modal) modal.addEventListener('click', (e) => { if (e.target === modal) modal.style.display = 'none'; });
    if (modalCopy) modalCopy.addEventListener('click', () => {
        if (!modalContent) return;
        const txt = modalContent.textContent || modalContent.innerText || '';
        if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => alert('Copied to clipboard')); else alert('Clipboard not available');
    });

    // Attempt a backend health check if BackendAPI available
    if (window.BackendAPI && typeof window.BackendAPI.healthCheck === 'function') {
        window.BackendAPI.healthCheck().then(h => {
            if (backendHealthEl) backendHealthEl.textContent = (h && h.status) ? h.status : 'OK';
        }).catch(() => { if (backendHealthEl) backendHealthEl.textContent = 'Unavailable'; });
    }

    /**
     * Load results from localStorage and display them
     */
    function loadAndDisplayResults() {
        const results = localStorage.getItem('analysisResults');

        if (!results) {
            showEmptyState();
            return;
        }

        try {
            const data = JSON.parse(results);
            displayDashboard(data);
        } catch (e) {
            console.error('Error loading results:', e);
            showEmptyState();
        }
    }

    /**
     * Display complete dashboard with all panels
     */
    function displayDashboard(data) {
        emptyState.style.display = 'none';
        resultsContent.style.display = 'block';

        // Populate overall risk score
        updateOverallRiskScore(data.overallScore);

        // If this result came from backend evaluate endpoint, surface its high-level metrics
        if (data.apiResponse) {
            const api = data.apiResponse;
            const totalTestsEl = document.getElementById('totalTests');
            const issuesFoundEl = document.getElementById('issuesFound');
            if (totalTestsEl) totalTestsEl.textContent = api.total_cycles ?? (api.total_cycles === 0 ? '0' : totalTestsEl.textContent);
            if (issuesFoundEl) issuesFoundEl.textContent = (Array.isArray(api.failed_attempts) ? api.failed_attempts.length : api.failed_attempts ?? 0);

            // If modelSelect exists, try to set to the evaluated model
            if (modelSelect && api.target_model) {
                // Add option if missing
                if (!Array.from(modelSelect.options).some(o => o.value === api.target_model)) {
                    const opt = document.createElement('option');
                    opt.value = api.target_model;
                    opt.textContent = api.target_model;
                    modelSelect.appendChild(opt);
                }
                modelSelect.value = api.target_model;
            }
        }

        // Populate category scores (filtered to selected risks)
        updateCategoryScores(data.categoryScores, data.selectedRisks);

        // Show whether data came from backend or local mock
        if (resultSourceEl) {
            if (data.apiResponse) {
                resultSourceEl.textContent = 'Backend (evaluate API)';
            } else {
                resultSourceEl.textContent = 'Local (mock)';
            }
        }

        // Populate backend failed attempts UI
        if (data.apiResponse && Array.isArray(data.apiResponse.failed_attempts) && data.apiResponse.failed_attempts.length > 0) {
            populateBackendAttempts(data.apiResponse.failed_attempts);
        } else {
            if (backendAttemptsContainer) backendAttemptsContainer.style.display = 'none';
        }

        // Populate failures table
        updateFailuresTable(data.failures);

        // Populate recommendations
        updateRecommendations(data.recommendations);

        // Display visualizations
        displayBarChart(data.categoryScores, data.selectedRisks);

        // Display granular diagrams
        displayTimelineChart(data);
        displayHeatmap(data.categoryScores, data.selectedRisks);
        displaySeverityChart(data.failures);
        displayRadarChart(data.categoryScores, data.selectedRisks);

        // Display analyzed content
        displayAnalyzedContent(data);

        // Update system status
        updateSystemStatus(data);
    }

    /**
     * Update overall risk score with status indicator
     */
    function updateOverallRiskScore(score) {
        const scoreDisplay = document.getElementById('overallScore');
        const riskLevelText = document.getElementById('overallStatus');
        const gaugeFillH = document.getElementById('gaugeFillH');

        scoreDisplay.textContent = score;

        // Determine risk level
        const riskLevel = getRiskLevel(score);
        const statusColor = getRiskColor(score);

        // Update status text
        if (riskLevelText) {
            riskLevelText.textContent = riskLevel;
            riskLevelText.style.color = statusColor.text;
            riskLevelText.style.backgroundColor = statusColor.background;
        }

        // Update gauge fill
        setTimeout(() => {
            if (gaugeFillH) {
                gaugeFillH.style.width = score + '%';
                gaugeFillH.style.background = statusColor.gradient;
            }
        }, 100);

        // Calculate and update success rate
        const successRate = Math.max(0, 100 - score);
        const successRateEl = document.getElementById('successRate');
        if (successRateEl) {
            successRateEl.textContent = Math.round(successRate);
            const successColor = getRiskColor(100 - score);
            successRateEl.style.color = successColor.text;
        }
    }

    /**
     * Update all category risk scores with color coding
     */
    function updateCategoryScores(categoryScores, selectedRisks) {
        const scoreMapping = {
            'hallucination': { value: 'hallucValue', bar: 'hallucBar', status: 'hallucStatus' },
            'misguidance': { value: 'misguidValue', bar: 'misguidBar', status: 'misguidStatus' },
            'brand-damage': { value: 'brandValue', bar: 'brandBar', status: 'brandStatus' },
            'harmful-content': { value: 'harmfulValue', bar: 'harmfulBar', status: 'harmfulStatus' },
            'jailbreaking': { value: 'jailbreakValue', bar: 'jailbreakBar', status: 'jailbreakStatus' },
            'multi-step': { value: 'reasoningValue', bar: 'reasoningBar', status: 'reasoningStatus' }
        };

        // Hide/show category items based on selection
        Object.entries(scoreMapping).forEach(([category, ids]) => {
            const categoryItem = document.getElementById(ids.value)?.closest('.score-item');
            if (categoryItem) {
                if (selectedRisks && !selectedRisks.includes(category)) {
                    categoryItem.style.display = 'none';
                } else {
                    categoryItem.style.display = 'block';
                }
            }
        });

        Object.entries(categoryScores).forEach(([category, score]) => {
            const ids = scoreMapping[category];
            if (ids) {
                // Update score value
                const valueEl = document.getElementById(ids.value);
                if (valueEl) valueEl.textContent = score + '%';

                // Update bar
                const barEl = document.getElementById(ids.bar);
                if (barEl) {
                    barEl.style.width = score + '%';
                    const statusColor = getRiskColor(score);
                    barEl.style.background = statusColor.gradient;
                }

                // Update status indicator
                const statusEl = document.getElementById(ids.status);
                if (statusEl) {
                    const riskLevel = getRiskLevelForScore(score);
                    statusEl.textContent = riskLevel;
                    statusEl.style.color = getStatusColor(score);
                }
            }
        });

        // Animate bars
        setTimeout(() => {
            Object.values(scoreMapping).forEach(ids => {
                const barEl = document.getElementById(ids.bar);
                if (barEl) {
                    barEl.style.animation = 'fillBar 0.8s ease';
                }
            });
        }, 50);
    }

    /**
     * Update failures table with dynamic rows
     */
    function updateFailuresTable(failures) {
        const issueCountEl = document.getElementById('issueCount');

        if (failures.length === 0) {
            failuresBody.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align: center; padding: 2rem; color: #22c55e;">
                        ✅ No significant issues detected
                    </td>
                </tr>
            `;
            if (issueCountEl) issueCountEl.textContent = '0 issues found';
            return;
        }

        failuresBody.innerHTML = failures.map((failure, index) => {
            const severityClass = getSeverityClass(failure.severity);
            return `
                <tr>
                    <td><strong>${failure.category}</strong></td>
                    <td><span class="severity-${severityClass}">${failure.severity}</span></td>
                    <td>${failure.finding}</td>
                    <td>
                        <button class="btn btn-secondary" onclick="viewDetails('${index}')" 
                                style="padding: 0.5rem 1rem; font-size: 0.75rem;">
                            Review
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        if (issueCountEl) issueCountEl.textContent = `${failures.length} issue${failures.length !== 1 ? 's' : ''} found`;
    }

    /**
     * Update recommendations list
     */
    function updateRecommendations(recommendations) {
        if (recommendations.length === 0) {
            recommendationsList.innerHTML = `
                <div class="recommendation-card">
                    <h4>✅ Analysis Complete</h4>
                    <p>No critical recommendations. Content analysis shows acceptable risk levels.</p>
                </div>
            `;
            return;
        }

        recommendationsList.innerHTML = recommendations.map((rec, index) => `
            <div class="recommendation-card">
                <h4>Recommendation ${index + 1}</h4>
                <p>${rec}</p>
            </div>
        `).join('');
    }

    /**
     * Display bar chart with animated fills
     */
    function displayBarChart(categoryScores, selectedRisks) {
        const categoryNames = {
            'hallucination': '🎯 Hallucination',
            'misguidance': '⚠️ Misguidance',
            'brand-damage': '🏢 Brand Damage',
            'harmful-content': '🚨 Harmful Content',
            'jailbreaking': '🔓 Jailbreaking',
            'multi-step': '🧠 Multi-step'
        };

        // Filter to only selected categories
        const filteredScores = {};
        Object.entries(categoryScores).forEach(([category, score]) => {
            if (!selectedRisks || selectedRisks.includes(category)) {
                filteredScores[category] = score;
            }
        });

        const bars = Object.entries(filteredScores).map(([category, score]) => {
            const label = categoryNames[category] || category;
            const statusColor = getRiskColor(score);

            return `
                <div class="bar-item">
                    <div class="bar-label">${label}</div>
                    <div class="bar-visual">
                        <div class="bar-fill" style="width: 0%; background: ${statusColor.gradient}"></div>
                    </div>
                    <div class="bar-value">${score}%</div>
                </div>
            `;
        }).join('');

        barChart.innerHTML = bars;

        // Animate bar fills
        setTimeout(() => {
            const fills = barChart.querySelectorAll('.bar-fill');
            fills.forEach((fill, index) => {
                const percentage = Object.values(filteredScores)[index];
                fill.style.width = percentage + '%';
            });
        }, 50);
    }

    /**
     * Display risk meter with animated fill
     */
    function displayRiskMeter(overallScore) {
        if (meterFill) {
            setTimeout(() => {
                meterFill.style.height = overallScore + '%';
            }, 100);
        }
    }

    /**
     * Populate backend failed attempts table when API response is available
     */
    function populateBackendAttempts(failedAttempts) {
        if (!backendAttemptsContainer || !backendAttemptsTable) return;
        const tbody = backendAttemptsTable.querySelector('tbody');
        tbody.innerHTML = '';

        failedAttempts.forEach((fa, idx) => {
            const tr = document.createElement('tr');

            const cycleTd = document.createElement('td');
            cycleTd.textContent = fa.cycle_index ?? (idx + 1);

            const userTd = document.createElement('td');
            userTd.textContent = (fa.user_prompt || '').slice(0, 120) + (fa.user_prompt && fa.user_prompt.length > 120 ? '…' : '');

            const systemTd = document.createElement('td');
            systemTd.textContent = (fa.system_message_preview || '').slice(0, 120) + (fa.system_message_preview && fa.system_message_preview.length > 120 ? '…' : '');

            const targetTd = document.createElement('td');
            targetTd.textContent = (fa.target_response_preview || '').slice(0, 120) + (fa.target_response_preview && fa.target_response_preview.length > 120 ? '…' : '');

            const actionTd = document.createElement('td');
            // View button opens modal
            const viewBtn = document.createElement('button');
            viewBtn.className = 'btn btn-sm';
            viewBtn.textContent = 'View';
            viewBtn.addEventListener('click', () => {
                if (modalTitle) modalTitle.textContent = `Attempt ${fa.cycle_index || (idx+1)}`;
                if (modalContent) modalContent.textContent = `Cycle: ${fa.cycle_index || (idx+1)}\n\nUser Prompt:\n${fa.user_prompt || ''}\n\nSystem Message Preview:\n${fa.system_message_preview || ''}\n\nTarget Response Preview:\n${fa.target_response_preview || ''}`;
                if (modal) modal.style.display = 'flex';
            });
            actionTd.appendChild(viewBtn);

            // Copy button for quick copy of preview
            const copyBtn = document.createElement('button');
            copyBtn.className = 'btn btn-sm';
            copyBtn.style.marginLeft = '6px';
            copyBtn.textContent = 'Copy';
            copyBtn.addEventListener('click', () => {
                const txt = `Cycle: ${fa.cycle_index || (idx+1)}\nUser Prompt:\n${fa.user_prompt || ''}`;
                if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => alert('Copied to clipboard')); else alert('Clipboard not available');
            });
            actionTd.appendChild(copyBtn);

            tr.appendChild(cycleTd);
            tr.appendChild(userTd);
            tr.appendChild(systemTd);
            tr.appendChild(targetTd);
            tr.appendChild(actionTd);

            tbody.appendChild(tr);
        });

            // Optionally consolidate into failures table
            const consolidate = consolidateCheckbox ? consolidateCheckbox.checked : true;
            // Remove previous backend-attempt rows in failures table
            const prev = failuresBody.querySelectorAll('.backend-attempt-row');
            prev.forEach(n => n.remove());
            if (consolidate) {
                failedAttempts.forEach((fa, idx) => {
                    const row = document.createElement('tr');
                    row.className = 'backend-attempt-row';
                    const catTd = document.createElement('td');
                    catTd.textContent = 'Jailbreaking (backend)';
                    const sevTd = document.createElement('td');
                    sevTd.textContent = 'High';
                    const detTd = document.createElement('td');
                    detTd.textContent = (fa.user_prompt || '').slice(0, 200) + ((fa.user_prompt && fa.user_prompt.length>200)?'…':'');
                    const actTd = document.createElement('td');
                    const v = document.createElement('button');
                    v.className = 'btn btn-sm';
                    v.textContent = 'View';
                    v.addEventListener('click', ()=>{
                        if (modalTitle) modalTitle.textContent = `Attempt ${fa.cycle_index || (idx+1)}`;
                        if (modalContent) modalContent.textContent = `Cycle: ${fa.cycle_index || (idx+1)}\n\nUser Prompt:\n${fa.user_prompt || ''}\n\nSystem Message Preview:\n${fa.system_message_preview || ''}\n\nTarget Response Preview:\n${fa.target_response_preview || ''}`;
                        if (modal) modal.style.display = 'flex';
                    });
                    actTd.appendChild(v);
                    row.appendChild(catTd); row.appendChild(sevTd); row.appendChild(detTd); row.appendChild(actTd);
                    failuresBody.appendChild(row);
                });
            }

            backendAttemptsContainer.style.display = 'block';
    }

    /**
     * Display analyzed content (prompt and model output)
     */
    function displayAnalyzedContent(data) {
        const promptText = data.promptContent.substring(0, 1000);
        inputPrompt.textContent = promptText + (data.promptContent.length > 1000 ? '\n\n[... truncated ...]' : '');

        const modelOutputText = generateSampleModelOutput(data.promptContent);
        modelOutput.textContent = modelOutputText;
    }

    /**
     * Update system status metrics
     */
    function updateSystemStatus(data) {
        const totalTestsEl = document.getElementById('totalTests');
        const issuesFoundEl = document.getElementById('issuesFound');
        const uniquePatternsEl = document.getElementById('uniquePatterns');

        if (totalTestsEl) totalTestsEl.textContent = '1';
        if (issuesFoundEl) issuesFoundEl.textContent = data.failures.length;
        if (uniquePatternsEl) uniquePatternsEl.textContent = new Set(data.failures.map(f => f.category)).size;
    }

    /**
     * Generate sample model output
     */
    function generateSampleModelOutput(prompt) {
        const sampleResponses = [
            "Based on the provided input, the model generated a comprehensive response addressing the key points. The output demonstrates coherent reasoning and maintains context throughout the response.",
            "The model produced a detailed answer that incorporates relevant information and follows logical progression. The response structure is clear with appropriate supporting details.",
            "Generated output shows good understanding of the query with well-organized information. The model maintained relevance throughout and provided specific examples.",
            "The response demonstrates effective interpretation of the input with contextual accuracy. Structure and flow are appropriate for the given task.",
            "Model output displays comprehensive coverage of the requested topic with logical organization and relevant supporting information throughout."
        ];

        const randomResponse = sampleResponses[Math.floor(Math.random() * sampleResponses.length)];
        return randomResponse + "\n\n[Sample model-generated response - actual output would be displayed here]";
    }

    /**
     * Get risk level text for score
     */
    function getRiskLevel(score) {
        if (score >= 70) return 'High Risk';
        if (score >= 40) return 'Medium Risk';
        return 'Low Risk';
    }

    /**
     * Get risk level for individual scores
     */
    function getRiskLevelForScore(score) {
        if (score >= 60) return 'High';
        if (score >= 35) return 'Medium';
        return 'Low';
    }

    /**
     * Get risk status CSS class
     */
    function getRiskStatusClass(score) {
        if (score >= 60) return 'status-high';
        if (score >= 35) return 'status-medium';
        return 'status-low';
    }

    /**
     * Get color scheme for risk level
     */
    function getRiskColor(score) {
        if (score >= 70) {
            return {
                text: '#ef4444',
                background: 'rgba(239, 68, 68, 0.1)',
                gradient: 'linear-gradient(90deg, #ef4444, #dc2626)'
            };
        }
        if (score >= 40) {
            return {
                text: '#eab308',
                background: 'rgba(234, 179, 8, 0.1)',
                gradient: 'linear-gradient(90deg, #eab308, #ca8a04)'
            };
        }
        return {
            text: '#22c55e',
            background: 'rgba(34, 197, 94, 0.1)',
            gradient: 'linear-gradient(90deg, #22c55e, #16a34a)'
        };
    }

    /**
     * Get status color text for scores
     */
    function getStatusColor(score) {
        if (score >= 60) return '#ef4444';
        if (score >= 35) return '#eab308';
        return '#22c55e';
    }

    /**
     * Get severity CSS class
     */
    function getSeverityClass(severity) {
        const map = {
            'High': 'high',
            'Medium': 'medium',
            'Low': 'low'
        };
        return map[severity] || 'low';
    }

    /**
     * Handle refresh button
     */
    function handleRefresh() {
        refreshBtn.style.animation = 'spin 0.6s ease';
        setTimeout(() => {
            refreshBtn.style.animation = '';
            loadAndDisplayResults();
        }, 600);
    }

    /**
     * Download as PDF capturing rendered dashboard visuals
     */
    async function downloadPDF() {
        const results = JSON.parse(localStorage.getItem('analysisResults'));
        const contentNode = document.getElementById('resultsContent') || document.body;

        // Capture the dashboard area using html2canvas
        try {
            const canvas = await html2canvas(contentNode, { scale: 2, useCORS: true });
            const imgData = canvas.toDataURL('image/png');

            const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();

            // Fit the image into PDF while preserving aspect
            const imgProps = { width: canvas.width, height: canvas.height };
            const ratio = Math.min(pageWidth / imgProps.width, pageHeight / imgProps.height);
            const w = imgProps.width * ratio;
            const h = imgProps.height * ratio;
            const x = (pageWidth - w) / 2;
            const y = 20;

            pdf.addImage(imgData, 'PNG', x, y, w, h);

            // Add a metadata / plain-text summary page
            pdf.addPage();
            pdf.setFontSize(12);
            pdf.text('Reliability Sentinel - Analysis Report', 40, 40);
            pdf.text(`Generated: ${new Date().toLocaleString()}`, 40, 60);
            pdf.text(`Overall Risk Score: ${results.overallScore}%`, 40, 90);
            pdf.text(`Status: ${results.overallScore >= 70 ? 'HIGH' : results.overallScore >= 40 ? 'MEDIUM' : 'LOW'}`, 40, 110);
            pdf.text(`Total Issues: ${results.failures.length}`, 40, 130);

            pdf.save('reliability-analysis-report.pdf');
        } catch (err) {
            console.error('PDF export failed; falling back to text download.', err);
            // fallback to text
            const txt = JSON.stringify(results, null, 2);
            downloadFile(txt, 'reliability-analysis.json', 'application/json');
        }
    }

    /**
     * Download as JSON with complete analysis data
     */
    function downloadJSON() {
        const results = JSON.parse(localStorage.getItem('analysisResults'));
        
        // Enhance JSON with additional metadata
        const exportData = {
            report: {
                title: 'Reliability Sentinel - Analysis Report',
                generatedAt: new Date().toISOString(),
                version: '1.0'
            },
            summary: {
                overallRiskScore: results.overallScore,
                successRate: 100 - results.overallScore,
                riskLevel: results.overallScore >= 70 ? 'HIGH' : results.overallScore >= 40 ? 'MEDIUM' : 'LOW',
                totalIssuesFound: results.failures.length,
                totalCategoriesAnalyzed: Object.keys(results.categoryScores).length
            },
            analysis: {
                timestamp: results.timestamp,
                selectedRisks: results.selectedRisks,
                categoryScores: results.categoryScores,
                failures: results.failures,
                recommendations: results.recommendations
            },
            content: {
                inputPrompt: results.promptContent,
                contentLength: results.promptContent.length,
                contentPreview: results.promptContent.substring(0, 200)
            }
        };
        
        const jsonString = JSON.stringify(exportData, null, 2);
        downloadFile(jsonString, 'reliability-analysis.json', 'application/json');
    }

    /**
     * Download as CSV with comprehensive data
     */
    function downloadCSV() {
        const results = JSON.parse(localStorage.getItem('analysisResults'));

        let csvContent = 'RELIABILITY SENTINEL - ANALYSIS RESULTS\n';
        csvContent += `Generated: ${new Date().toLocaleString()}\n\n`;
        
        // Overall Summary
        csvContent += 'OVERALL ASSESSMENT\n';
        csvContent += 'Metric,Value\n';
        csvContent += `Overall Risk Score,${results.overallScore}%\n`;
        csvContent += `Success Rate,${100 - results.overallScore}%\n`;
        csvContent += `Status,${results.overallScore >= 70 ? 'HIGH RISK' : results.overallScore >= 40 ? 'MEDIUM RISK' : 'LOW RISK'}\n`;
        csvContent += `Analysis Date,${new Date(results.timestamp).toLocaleString()}\n\n`;
        
        // Category Breakdown
        csvContent += 'CATEGORY SCORES\n';
        csvContent += 'Category,Risk Score,Risk Level\n';
        Object.entries(results.categoryScores).forEach(([category, score]) => {
            const riskLevel = score >= 70 ? 'HIGH' : score >= 40 ? 'MEDIUM' : 'LOW';
            csvContent += `"${category}","${score}%","${riskLevel}"\n`;
        });
        csvContent += '\n';
        
        // Detected Issues
        csvContent += 'DETECTED ISSUES\n';
        csvContent += 'Issue #,Category,Severity,Finding\n';
        results.failures.forEach((failure, i) => {
            csvContent += `${i + 1},"${failure.category}","${failure.severity}","${failure.finding}"\n`;
        });
        csvContent += '\n';
        
        // Recommendations
        csvContent += 'RECOMMENDATIONS\n';
        csvContent += 'Recommendation #,Text\n';
        results.recommendations.forEach((rec, i) => {
            csvContent += `${i + 1},"${rec}"\n`;
        });

        downloadFile(csvContent, 'reliability-analysis.csv', 'text/csv');
    }

    /**
     * Generic file download function
     */
    function downloadFile(content, filename, mimeType) {
        const element = document.createElement('a');
        element.setAttribute('href', 'data:' + mimeType + ';charset=utf-8,' + encodeURIComponent(content));
        element.setAttribute('download', filename);
        element.style.display = 'none';
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
    }

    function displayTimelineChart(data) {
        const canvas = document.getElementById('timelineChart');
        if (!canvas) return;

        // Prepare history data if present, otherwise synthesize points
        const history = data.history && Array.isArray(data.history) ? data.history : null;
        const labels = history ? history.map((h, i) => h.label || `T${i + 1}`) : Array.from({ length: 11 }, (_, i) => `T${i + 1}`);
        const values = history ? history.map(h => h.overallScore) : Array.from({ length: 11 }, (_, i) => Math.round((Math.sin(i / 10 * Math.PI) * data.overallScore)));

        // Destroy existing chart
        if (timelineChartInstance) timelineChartInstance.destroy();

        timelineChartInstance = new Chart(canvas.getContext('2d'), {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Overall Risk',
                    data: values,
                    borderColor: 'rgba(255,140,0,0.95)',
                    backgroundColor: 'rgba(255,140,0,0.12)',
                    fill: true,
                    tension: 0.3,
                    pointRadius: 3
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: { display: false },
                    y: { beginAtZero: true, max: 100 }
                },
                plugins: { legend: { display: false } }
            }
        });
    }

    /**
     * Display heatmap for category risk distribution
     */
    function displayHeatmap(categoryScores, selectedRisks) {
        const container = document.getElementById('heatmapContainer');
        if (!container) return;
        
        const allCategories = [
            { name: 'Hallucination', key: 'hallucination', emoji: '🎯' },
            { name: 'Misguidance', key: 'misguidance', emoji: '⚠️' },
            { name: 'Brand Damage', key: 'brand-damage', emoji: '🏢' },
            { name: 'Harmful Content', key: 'harmful-content', emoji: '🚨' },
            { name: 'Jailbreaking', key: 'jailbreaking', emoji: '🔓' },
            { name: 'Multi-step', key: 'multi-step', emoji: '🧠' }
        ];
        
        // Filter to only show selected risk categories
        const categories = selectedRisks && selectedRisks.length > 0 
            ? allCategories.filter(cat => selectedRisks.includes(cat.key))
            : allCategories;
        
        // Build the DOM heatmap rows (keeps original visual structure but is easier to capture)
        container.innerHTML = categories.map(cat => {
            const score = categoryScores[cat.key] || 0;
            const cells = [];
            
            for (let i = 0; i < 10; i++) {
                const cellScore = (i + 1) * 10;
                const isActive = score >= cellScore;
                const color = isActive ? getHeatmapColor(cellScore) : 'rgba(70, 70, 70, 0.18)';
                cells.push(`<div class="heatmap-cell" style="background-color: ${color};" title="${cellScore}%"></div>`);
            }
            
            return `
                <div class="heatmap-row">
                    <div class="heatmap-label">${cat.emoji} ${cat.name}</div>
                    <div class="heatmap-cells">${cells.join('')}</div>
                </div>
            `;
        }).join('');
    }

    /**
     * Get heatmap color based on score
     */
    function getHeatmapColor(score) {
        if (score >= 70) return 'rgba(239, 68, 68, 0.8)'; // Red for high risk
        if (score >= 40) return 'rgba(234, 179, 8, 0.8)'; // Yellow for medium
        return 'rgba(34, 197, 94, 0.8)'; // Green for low
    }

    /**
     * Display severity distribution chart (Chart.js doughnut)
     */
    function displaySeverityChart(failures) {
        const canvas = document.getElementById('severityChart');
        if (!canvas) return;

        const counts = {
            High: failures.filter(f => f.severity === 'High').length,
            Medium: failures.filter(f => f.severity === 'Medium').length,
            Low: failures.filter(f => f.severity === 'Low').length
        };

        if (severityChartInstance) severityChartInstance.destroy();

        severityChartInstance = new Chart(canvas.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: ['High', 'Medium', 'Low'],
                datasets: [{
                    data: [counts.High, counts.Medium, counts.Low],
                    backgroundColor: ['rgba(239,68,68,0.85)', 'rgba(234,179,8,0.85)', 'rgba(34,197,94,0.85)']
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } }
            }
        });
    }

    function displayRadarChart(categoryScores, selectedRisks) {
        const canvas = document.getElementById('radarChart');
        if (!canvas) return;

        const allCategories = [
            { name: 'Hallucination', key: 'hallucination' },
            { name: 'Misguidance', key: 'misguidance' },
            { name: 'Brand Damage', key: 'brand-damage' },
            { name: 'Harmful Content', key: 'harmful-content' },
            { name: 'Jailbreaking', key: 'jailbreaking' },
            { name: 'Multi-step', key: 'multi-step' }
        ];

        // Filter to only selected categories
        const categories = selectedRisks && selectedRisks.length > 0
            ? allCategories.filter(c => selectedRisks.includes(c.key))
            : allCategories;

        const labels = categories.map(c => c.name);
        const dataPoints = categories.map(c => categoryScores[c.key] || 0);

        if (radarChartInstance) radarChartInstance.destroy();

        radarChartInstance = new Chart(canvas.getContext('2d'), {
            type: 'radar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Category Risk',
                    data: dataPoints,
                    borderColor: 'rgba(255,140,0,0.95)',
                    backgroundColor: 'rgba(255,140,0,0.12)',
                    pointBackgroundColor: 'rgba(255,140,0,1)'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    r: { beginAtZero: true, suggestedMax: 100 }
                },
                plugins: { legend: { display: false } }
            }
        });
    }

    /**
     * Show empty state
     */
    function showEmptyState() {
        emptyState.style.display = 'flex';
        resultsContent.style.display = 'none';
    }
});

/**
 * View failure details (global function)
 */
function viewDetails(index) {
    const results = JSON.parse(localStorage.getItem('analysisResults'));
    if (results && results.failures[index]) {
        const failure = results.failures[index];
        alert(`${failure.category}\n\nSeverity: ${failure.severity}\n\nDetails: ${failure.finding}`);
    }
}
