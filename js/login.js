/**
 * Login Page
 * Handles login form submission and authentication
 */

document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('loginForm');

    loginForm.addEventListener('submit', function(e) {
        e.preventDefault();

        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value.trim();
        const rememberMe = document.getElementById('remember').checked;

        // Basic validation
        if (!email || !password) {
            alert('⚠️ Please enter both email and password');
            return;
        }

        // Show loading state
        const submitBtn = loginForm.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.disabled = true;
        submitBtn.textContent = '⏳ Signing in...';

        // Simulate authentication (replace with real API call)
        setTimeout(() => {
            // Mock authentication - in production, validate with backend
            if (email && password.length >= 6) {
                // Save user session
                const userSession = {
                    email: email,
                    loginTime: new Date().toISOString(),
                    rememberMe: rememberMe
                };
                localStorage.setItem('userSession', JSON.stringify(userSession));

                // Redirect to home
                window.location.href = 'home.html';
            } else {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText;
                alert('❌ Invalid credentials. Please try again.');
            }
        }, 1500);
    });
});
