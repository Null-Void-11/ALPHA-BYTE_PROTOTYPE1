// settings.js - manage preferences and defaults

document.addEventListener('DOMContentLoaded', function() {
    const defaultCategoriesEl = document.getElementById('defaultCategories');
    const saveBtn = document.getElementById('saveSettingsBtn');
    const resetBtn = document.getElementById('resetSettingsBtn');
    const themeSelect = document.getElementById('themeSelect');
    const apiKeyEl = document.getElementById('defaultApiKey');

    const categories = [
        { id: 'hallucination', label: 'Hallucination' },
        { id: 'misguidance', label: 'Misguidance' },
        { id: 'brand-damage', label: 'Brand Damage' },
        { id: 'harmful-content', label: 'Harmful Content' },
        { id: 'jailbreaking', label: 'Jailbreaking' },
        { id: 'multi-step', label: 'Multi-step' }
    ];

    function init() {
        // populate checkboxes in grid
        defaultCategoriesEl.innerHTML = categories.map(c => `
            <label>
                <input type="checkbox" id="def-${c.id}" value="${c.id}" />
                <span>${c.label}</span>
            </label>
        `).join('');

        // load saved settings
        const saved = JSON.parse(localStorage.getItem('rsSettings') || '{}');
        if (saved.defaultCategories) {
            saved.defaultCategories.forEach(id => {
                const el = document.getElementById('def-' + id);
                if (el) el.checked = true;
            });
        } else {
            // default: all checked
            categories.forEach(c => {
                const el = document.getElementById('def-' + c.id);
                if (el) el.checked = true;
            });
        }

        if (saved.theme) themeSelect.value = saved.theme;
        if (saved.defaultApiKey) apiKeyEl.value = saved.defaultApiKey;
    }

    function save() {
        const checked = Array.from(defaultCategoriesEl.querySelectorAll('input[type=checkbox]'))
            .filter(i => i.checked)
            .map(i => i.value);
        const settings = {
            defaultCategories: checked,
            theme: themeSelect.value,
            defaultApiKey: apiKeyEl.value
        };
        localStorage.setItem('rsSettings', JSON.stringify(settings));
        alert('✓ Settings saved locally.');
    }

    function resetDefaults() {
        if (!confirm('Reset settings to defaults?')) return;
        localStorage.removeItem('rsSettings');
        init();
        alert('✓ Settings reset to defaults.');
    }

    saveBtn.addEventListener('click', save);
    resetBtn.addEventListener('click', resetDefaults);

    init();
});
