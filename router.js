/**
 * FluxRoute - Custom client-side router
 */
export class Router {
  constructor(options = {}) {
    this.routes = [];
    this.mode = options.mode || 'history'; // 'history' or 'hash'
    this.rootElem = options.rootElem || document.getElementById('app');
    this.currentRoute = null;
    this.beforeEachHook = null;
    this.notFoundHandler = null;

    // Bind event handlers
    this.handlePopState = this.handlePopState.bind(this);
    this.handleHashChange = this.handleHashChange.bind(this);
    
    this.init();
  }

  /**
   * Register a new route
   * @param {string} path - Route pattern (e.g., '/profile/:username')
   * @param {Function} handler - Page render function that returns HTML string or Promise<HTML string>
   * @param {Object} options - Custom options (e.g., { requiresAuth: true })
   */
  add(path, handler, options = {}) {
    // Parse param keys from path (e.g., /profile/:username -> keys = ['username'])
    const keys = [];
    const pattern = path
      .replace(/\//g, '\\/') // escape slashes
      .replace(/:(\w+)/g, (_, key) => {
        keys.push(key);
        return '([^\\/]+)'; // capture group for parameter
      });

    const regex = new RegExp(`^${pattern}$`);

    this.routes.push({
      path,
      regex,
      keys,
      handler,
      options
    });

    return this;
  }

  /**
   * Register global before-each route guard
   * @param {Function} guardFn - (to, from) => boolean | string | Promise<boolean | string>
   */
  beforeEach(guardFn) {
    this.beforeEachHook = guardFn;
    return this;
  }

  /**
   * Register fallback 404 handler
   * @param {Function} handler 
   */
  setNotFound(handler) {
    this.notFoundHandler = handler;
    return this;
  }

  /**
   * Get current URL path based on routing mode
   */
  getCurrentPath() {
    if (this.mode === 'hash') {
      // #/profile/alice -> /profile/alice
      const hash = window.location.hash;
      return hash.startsWith('#') ? hash.substring(1) || '/' : '/';
    } else {
      return window.location.pathname || '/';
    }
  }

  /**
   * Navigate programmatically to a path
   * @param {string} path - URL target
   * @param {boolean} addToHistory - Whether to push state
   */
  async navigate(path, addToHistory = true) {
    const fromPath = this.getCurrentPath();
    const cleanPath = this.mode === 'hash' && !path.startsWith('/') ? '/' + path : path;
    
    // 1. Find route matching target path
    const routeMatch = this.matchRoute(cleanPath);
    
    // 2. Resolve route guard check
    let targetRoute = routeMatch ? routeMatch.route : null;
    let targetPath = cleanPath;
    
    if (this.beforeEachHook) {
      const guardResult = await this.beforeEachHook(targetPath, fromPath, targetRoute ? targetRoute.options : {});
      if (guardResult === false) {
        // Cancel navigation
        return;
      } else if (typeof guardResult === 'string') {
        // Redirect to a different route
        this.navigate(guardResult, true);
        return;
      }
    }

    // 3. Update Address Bar/History State
    if (addToHistory) {
      if (this.mode === 'hash') {
        window.location.hash = cleanPath;
      } else {
        window.history.pushState(null, '', cleanPath);
      }
    }

    // 4. Render with Transition animations
    this.currentRoute = targetRoute;
    if (targetRoute) {
      await this.renderView(targetRoute, routeMatch.params);
    } else if (this.notFoundHandler) {
      await this.renderView({ handler: this.notFoundHandler, path: '404' }, {});
    } else {
      this.rootElem.innerHTML = '<div style="padding: 2rem;">Page Not Found (404)</div>';
    }
  }

  /**
   * Match current path against registered routes
   */
  matchRoute(path) {
    // Strip trailing slash unless it's just '/'
    const sanitized = path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
    
    for (const route of this.routes) {
      const match = sanitized.match(route.regex);
      if (match) {
        // Extract parameters
        const params = {};
        route.keys.forEach((key, index) => {
          params[key] = decodeURIComponent(match[index + 1]);
        });
        return { route, params };
      }
    }
    return null;
  }

  /**
   * Render view to the DOM container with transition fade-out/fade-in
   */
  async renderView(route, params) {
    // Dispatch custom route start event
    window.dispatchEvent(new CustomEvent('route-start', { detail: { path: route.path } }));

    // Find active view container
    const activeView = this.rootElem.firstElementChild;

    // Apply fade-out animation if active view exists
    if (activeView) {
      activeView.classList.add('view-exit');
      // Wait for exit transition to complete (matches --transition-normal in CSS: 300ms)
      await new Promise(resolve => setTimeout(resolve, 250));
    }

    // Clear and render new layout
    this.rootElem.innerHTML = '';
    
    try {
      // Get markup from handler (can be string, HTMLElement, or a Promise resolving to either)
      const markup = await route.handler(params);
      
      const newView = document.createElement('div');
      newView.className = 'view-container';
      
      if (markup instanceof HTMLElement) {
        newView.appendChild(markup);
      } else {
        newView.innerHTML = markup;
      }

      this.rootElem.appendChild(newView);
      
      // Reset scroll position to top
      window.scrollTo(0, 0);

      // Dispatch route loaded success event
      window.dispatchEvent(new CustomEvent('route-end', { detail: { path: route.path, params } }));
    } catch (error) {
      console.error('Routing render error:', error);
      this.rootElem.innerHTML = `
        <div class="glass-panel text-center">
          <h2 style="color: var(--error);"><i class="fa-solid fa-triangle-exclamation"></i> Render Error</h2>
          <p>An error occurred while loading this page: ${error.message}</p>
          <button onclick="window.location.reload()" class="btn btn-primary mt-4">Reload App</button>
        </div>
      `;
      window.dispatchEvent(new CustomEvent('route-error', { detail: { error } }));
    }
  }

  /**
   * Listen to browser navigation changes
   */
  init() {
    if (this.mode === 'hash') {
      window.addEventListener('hashchange', this.handleHashChange);
      // Initialize matching
      if (!window.location.hash) {
        window.location.hash = '#/';
      } else {
        this.navigate(this.getCurrentPath(), false);
      }
    } else {
      window.addEventListener('popstate', this.handlePopState);
      // Initialize matching
      this.navigate(this.getCurrentPath(), false);
    }

    // Catch globally all marked route link clicks automatically
    document.addEventListener('click', e => {
      const link = e.target.closest('a[data-route]');
      if (link) {
        e.preventDefault();
        const href = link.getAttribute('href');
        this.navigate(href);
      }
    });
  }

  handlePopState() {
    this.navigate(this.getCurrentPath(), false);
  }

  handleHashChange() {
    this.navigate(this.getCurrentPath(), false);
  }

  /**
   * Change routing mode dynamically (e.g. from settings)
   */
  setMode(mode) {
    if (this.mode === mode) return;

    // Clean up old listeners
    if (this.mode === 'hash') {
      window.removeEventListener('hashchange', this.handleHashChange);
    } else {
      window.removeEventListener('popstate', this.handlePopState);
    }

    this.mode = mode;

    // Set location based on new mode
    const currentPath = this.getCurrentPath();
    if (mode === 'hash') {
      window.addEventListener('hashchange', this.handleHashChange);
      window.location.hash = currentPath;
    } else {
      window.addEventListener('popstate', this.handlePopState);
      // Clear hash in history
      window.history.pushState(null, '', currentPath);
      this.navigate(currentPath, false);
    }
  }

  /**
   * Destroy router instance (clean up listeners)
   */
  destroy() {
    window.removeEventListener('popstate', this.handlePopState);
    window.removeEventListener('hashchange', this.handleHashChange);
  }
}
