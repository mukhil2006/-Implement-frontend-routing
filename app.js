/**
 * FluxRoute App Entrance & Configuration
 */
import { Router } from './router.js';
import Home from './pages/home.js';
import Profile from './pages/profile.js';
import Dashboard from './pages/dashboard.js';
import Settings from './pages/settings.js';
import Login from './pages/login.js';
import NotFound from './pages/not-found.js';

// Global Redirect Path for protected routes
window.authRedirectTarget = null;

// ==========================================================================
// 1. Authentication Manager
// ==========================================================================
window.isLoggedIn = () => {
  return sessionStorage.getItem('fluxroute_user') !== null;
};

window.currentUser = () => {
  return sessionStorage.getItem('fluxroute_user');
};

window.login = (username) => {
  sessionStorage.setItem('fluxroute_user', username);
  updateHeaderAuthUI();
  window.showToast(`Welcome back, ${username}!`, 'success');
  
  // Resolve redirection
  const target = window.authRedirectTarget || '/dashboard';
  window.authRedirectTarget = null;
  window.appRouter.navigate(target);
};

window.logout = () => {
  const username = window.currentUser();
  sessionStorage.removeItem('fluxroute_user');
  updateHeaderAuthUI();
  window.showToast(`Logged out user: ${username}`, 'info');
  window.appRouter.navigate('/');
};

function updateHeaderAuthUI() {
  const authBtn = document.getElementById('auth-btn');
  if (!authBtn) return;

  if (window.isLoggedIn()) {
    authBtn.className = 'btn btn-primary';
    authBtn.innerHTML = `<i class="fa-solid fa-user"></i> <span>${window.currentUser()}</span>`;
    authBtn.onclick = () => window.appRouter.navigate('/dashboard');
  } else {
    authBtn.className = 'btn btn-secondary';
    authBtn.innerHTML = `<i class="fa-solid fa-arrow-right-to-bracket"></i> <span>Login</span>`;
    authBtn.onclick = () => window.appRouter.navigate('/login');
  }
}

// ==========================================================================
// 2. Global Theme Manager (Light / Dark)
// ==========================================================================
function initTheme() {
  const themeToggle = document.getElementById('theme-toggle');
  if (!themeToggle) return;

  // Retrieve saved preference or default to dark
  const savedTheme = localStorage.getItem('fluxroute_theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);

  themeToggle.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('fluxroute_theme', newTheme);
    
    // Animate button spin icon slightly on click
    const icon = themeToggle.querySelector('i:not([style*="display: none"])');
    if (icon) {
      icon.style.transition = 'transform 0.4s ease';
      icon.style.transform = 'rotate(180deg)';
      setTimeout(() => {
        icon.style.transform = '';
      }, 400);
    }
  });
}

// ==========================================================================
// 3. Global Toast Notifications
// ==========================================================================
window.showToast = (message, type = 'info') => {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  // Icon based on alert type
  let iconClass = 'fa-circle-info';
  if (type === 'success') iconClass = 'fa-circle-check';
  if (type === 'error') iconClass = 'fa-triangle-exclamation';

  toast.innerHTML = `
    <i class="fa-solid ${iconClass} toast-icon"></i>
    <span class="toast-message">${message}</span>
    <button class="toast-close" aria-label="Close Toast">
      <i class="fa-solid fa-xmark"></i>
    </button>
  `;

  // Append toast
  container.appendChild(toast);

  // Close event listener
  const closeBtn = toast.querySelector('.toast-close');
  const dismissToast = () => {
    toast.classList.add('toast-fade-out');
    toast.addEventListener('animationend', () => {
      toast.remove();
    });
  };

  if (closeBtn) {
    closeBtn.addEventListener('click', dismissToast);
  }

  // Auto-dismiss after 4 seconds
  setTimeout(dismissToast, 4000);
};

// ==========================================================================
// 4. Initialize Router
// ==========================================================================
const router = new Router({
  mode: 'history', // Use 'history' (HTML5 History API) by default
  rootElem: document.getElementById('app')
});

// Configure Routes
router
  .add('/', Home)
  .add('/profile', Profile)
  .add('/profile/:username', Profile)
  .add('/dashboard', Dashboard, { requiresAuth: true })
  .add('/settings', Settings)
  .add('/login', Login)
  .setNotFound(NotFound);

// Route Guard Hook
router.beforeEach((to, from, options) => {
  if (options.requiresAuth && !window.isLoggedIn()) {
    window.authRedirectTarget = to;
    window.showToast('Please sign in to access the dashboard.', 'error');
    return '/login';
  }
  return true;
});

// Expose router to global scope for page access
window.appRouter = router;

// Highlight Active Nav Links on Route Change
window.addEventListener('route-end', (e) => {
  const activePath = router.getCurrentPath();
  const navLinks = document.querySelectorAll('.app-nav a');

  navLinks.forEach(link => {
    const href = link.getAttribute('href');
    
    if (href === '/') {
      if (activePath === '/') {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    } else {
      if (activePath.startsWith(href)) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    }
  });

  // Keep system header auth button updated
  updateHeaderAuthUI();
});

// ==========================================================================
// 5. Initial App Setup
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  updateHeaderAuthUI();
  
  // Show welcome toast on first load
  setTimeout(() => {
    window.showToast('FluxRoute client SPA initialized successfully!', 'success');
  }, 500);
});
