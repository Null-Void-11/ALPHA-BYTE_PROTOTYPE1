// theme.js - apply saved theme across pages
(function(){
    function applyTheme(theme) {
        if (theme === 'light') {
            document.documentElement.setAttribute('data-theme', 'light');
        } else {
            document.documentElement.setAttribute('data-theme', 'dark');
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        try {
            const s = JSON.parse(localStorage.getItem('rsSettings') || '{}');
            applyTheme(s.theme || 'dark');
        } catch (e) {
            applyTheme('dark');
        }
    });

    // expose setter
    window.rsApplyTheme = applyTheme;
})();
