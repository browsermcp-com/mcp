/**
 * Copyright (c) Microsoft Corporation.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import * as playwright from 'playwright';
import axios from 'axios';

export interface BrowserContextFactory {
  createContext(clientVersion?: { name: string; version: string; }): Promise<{ browserContext: playwright.BrowserContext, close: () => Promise<void> }>;
}

export function contextFactory(): BrowserContextFactory {
  return new AnchorContextFactory();
}

/**
 * ============================================================================
 * Environment Variable Configuration for AnchorBrowser Sessions
 * ============================================================================
 * 
 * Set these in Railway dashboard under Variables section.
 * 
 * REQUIRED:
 * ---------
 * ANCHOR_API_KEY              - Your AnchorBrowser API key (starts with "sk-")
 * 
 * PROXY SETTINGS:
 * ---------------
 * ANCHOR_PROXY_ACTIVE         - Enable/disable proxy: "true" or "false" (default: "false")
 * ANCHOR_PROXY_TYPE           - Proxy type (default: "anchor_residential")
 *                               Options: "anchor_residential", "anchor_datacenter", "anchor_proxy", "custom"
 * 
 * Geolocation (for Anchor proxies):
 * ANCHOR_PROXY_COUNTRY        - ISO country code, lowercase (e.g., "us", "gb", "de", "jp")
 * ANCHOR_PROXY_REGION         - Region/state code (e.g., "ca" for California, "ny" for New York)
 * ANCHOR_PROXY_CITY           - City name (e.g., "los-angeles", "new-york") - requires region!
 * 
 * Custom Proxy (when ANCHOR_PROXY_TYPE="custom"):
 * ANCHOR_PROXY_SERVER         - Proxy server address with port (e.g., "proxy.example.com:8080")
 * ANCHOR_PROXY_USERNAME       - Proxy authentication username
 * ANCHOR_PROXY_PASSWORD       - Proxy authentication password
 * 
 * SESSION SETTINGS:
 * -----------------
 * ANCHOR_SESSION_MAX_DURATION - Maximum session duration in minutes (default: "15")
 * ANCHOR_SESSION_IDLE_TIMEOUT - Idle timeout in minutes (default: "3")
 * ANCHOR_INITIAL_URL          - URL to navigate to when session starts (optional)
 * ANCHOR_LIVE_VIEW_READ_ONLY  - Make live view read-only: "true" or "false" (default: "false")
 * 
 * BROWSER SETTINGS:
 * -----------------
 * ANCHOR_RECORDING_ACTIVE     - Enable session recording: "true" or "false" (default: "false")
 * ANCHOR_ADBLOCK_ACTIVE       - Enable ad blocking: "true" or "false" (default: "true")
 * ANCHOR_POPUP_BLOCKER_ACTIVE - Enable popup/cookie banner blocking: "true" or "false" (default: "true")
 * ANCHOR_HEADLESS             - Enable headless mode: "true" or "false" (default: "false")
 * ANCHOR_CAPTCHA_SOLVER       - Enable CAPTCHA solver: "true" or "false" (default: "false")
 *                               NOTE: Requires proxy to be active!
 * ANCHOR_WEB_BOT_AUTH         - Enable Cloudflare Web Bot Auth: "true" or "false" (default: "false")
 *                               NOTE: Identifies as verified Anchor Browser bot to Cloudflare.
 *                               Only works on sites enrolled in Cloudflare's Verified Bots program.
 *                               Test at https://webbotauth.io/test
 * ANCHOR_FULLSCREEN           - Enable fullscreen mode: "true" or "false" (default: "false")
 * ANCHOR_P2P_DOWNLOAD         - Enable P2P downloads: "true" or "false" (default: "false")
 * ANCHOR_DISABLE_WEB_SECURITY - Disable web security: "true" or "false" (default: "false")
 * 
 * VIEWPORT SETTINGS:
 * ------------------
 * ANCHOR_VIEWPORT_WIDTH       - Viewport width in pixels (default: "1920")
 * ANCHOR_VIEWPORT_HEIGHT      - Viewport height in pixels (default: "1080")
 * 
 * PROFILE SETTINGS:
 * -----------------
 * ANCHOR_PROFILE_NAME         - Browser profile name to use/create (optional)
 * ANCHOR_PROFILE_PERSIST      - Persist profile changes: "true" or "false" (default: "false")
 * 
 * EXTENSIONS:
 * -----------
 * ANCHOR_EXTENSIONS           - Comma-separated list of extension UUIDs (optional)
 *
 * STORED CREDENTIALS (for automatic website login):
 * -------------------------------------------------
 * ANCHOR_CREDENTIALS          - JSON object mapping domains to login credentials (optional)
 *                               Format: {"domain.com": {"username": "user", "password": "pass"}}
 *                               Example for iboss: {"cloud.iboss.com": {"username": "user@company.com", "password": "secret"}}
 *                               The AI can use anchor_get_credentials tool to retrieve these when it encounters a login page.
 *
 * DEBUG:
 * ------
 * ANCHOR_DEBUG                - Enable debug logging: "true" or "false" (default: "false")
 * 
 * ============================================================================
 * RAILWAY QUICK START EXAMPLES:
 * ============================================================================
 * 
 * Basic setup (no proxy):
 *   ANCHOR_API_KEY=sk-your-key
 *   ANCHOR_PROXY_ACTIVE=false
 * 
 * With US residential proxy:
 *   ANCHOR_API_KEY=sk-your-key
 *   ANCHOR_PROXY_ACTIVE=true
 *   ANCHOR_PROXY_TYPE=anchor_residential
 *   ANCHOR_PROXY_COUNTRY=us
 * 
 * With geo-targeting (California, Los Angeles):
 *   ANCHOR_API_KEY=sk-your-key
 *   ANCHOR_PROXY_ACTIVE=true
 *   ANCHOR_PROXY_COUNTRY=us
 *   ANCHOR_PROXY_REGION=ca
 *   ANCHOR_PROXY_CITY=los-angeles
 * 
 * With CAPTCHA solver (requires proxy):
 *   ANCHOR_API_KEY=sk-your-key
 *   ANCHOR_PROXY_ACTIVE=true
 *   ANCHOR_CAPTCHA_SOLVER=true
 * 
 * With Cloudflare Web Bot Auth (for verified bot access):
 *   ANCHOR_API_KEY=sk-your-key
 *   ANCHOR_WEB_BOT_AUTH=true
 * 
 * With custom proxy:
 *   ANCHOR_API_KEY=sk-your-key
 *   ANCHOR_PROXY_ACTIVE=true
 *   ANCHOR_PROXY_TYPE=custom
 *   ANCHOR_PROXY_SERVER=proxy.example.com:8080
 *   ANCHOR_PROXY_USERNAME=myuser
 *   ANCHOR_PROXY_PASSWORD=mypass
 *
 * With stored credentials for automatic login (e.g., iboss):
 *   ANCHOR_API_KEY=sk-your-key
 *   ANCHOR_CREDENTIALS={"cloud.iboss.com": {"username": "user@company.com", "password": "yourpassword"}}
 *   ANCHOR_PROFILE_NAME=iboss-profile
 *   ANCHOR_PROFILE_PERSIST=true
 *
 * ============================================================================
 */

// Helper functions for environment variable parsing
function envToBoolean(value: string | undefined, defaultValue: boolean): boolean {
  if (value === undefined || value === '') return defaultValue;
  return value.toLowerCase() === 'true' || value === '1';
}

function envToNumber(value: string | undefined, defaultValue: number): number {
  if (value === undefined || value === '') return defaultValue;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
}

function envToString(value: string | undefined, defaultValue: string): string {
  return value?.trim() || defaultValue;
}

function envToStringOrUndefined(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

function envToStringArray(value: string | undefined): string[] | undefined {
  if (!value || value.trim() === '') return undefined;
  const items = value.split(',').map(s => s.trim()).filter(s => s.length > 0);
  return items.length > 0 ? items : undefined;
}

// Type definitions matching Anchor Browser API
interface AnchorProxyConfig {
  active: boolean;
  type?: 'anchor_residential' | 'anchor_datacenter' | 'anchor_proxy' | 'custom';
  country_code?: string;
  region?: string;
  city?: string;
  // Custom proxy fields
  server?: string;
  username?: string;
  password?: string;
}

interface AnchorSessionConfig {
  session: {
    initial_url?: string;
    proxy: AnchorProxyConfig;
    recording: {
      active: boolean;
    };
    timeout: {
      max_duration: number;
      idle_timeout: number;
    };
    live_view?: {
      read_only: boolean;
    };
  };
  browser: {
    profile?: {
      name: string;
      persist: boolean;
    };
    adblock: {
      active: boolean;
    };
    popup_blocker?: {
      active: boolean;
    };
    captcha_solver?: {
      active: boolean;
    };
    web_bot_auth?: {
      active: boolean;
    };
    headless: {
      active: boolean;
    };
    viewport?: {
      width: number;
      height: number;
    };
    fullscreen?: {
      active: boolean;
    };
    p2p_download?: {
      active: boolean;
    };
    disable_web_security?: {
      active: boolean;
    };
    extensions?: string[];
  };
}

function buildSessionConfig(): AnchorSessionConfig {
  // ===================
  // PROXY CONFIGURATION
  // ===================
  const proxyActive = envToBoolean(process.env.ANCHOR_PROXY_ACTIVE, false);
  const proxyType = envToString(process.env.ANCHOR_PROXY_TYPE, 'anchor_residential') as AnchorProxyConfig['type'];
  
  // Geolocation settings
  const proxyCountry = envToStringOrUndefined(process.env.ANCHOR_PROXY_COUNTRY);
  const proxyRegion = envToStringOrUndefined(process.env.ANCHOR_PROXY_REGION);
  const proxyCity = envToStringOrUndefined(process.env.ANCHOR_PROXY_CITY);
  
  // Custom proxy settings
  const proxyServer = envToStringOrUndefined(process.env.ANCHOR_PROXY_SERVER);
  const proxyUsername = envToStringOrUndefined(process.env.ANCHOR_PROXY_USERNAME);
  const proxyPassword = envToStringOrUndefined(process.env.ANCHOR_PROXY_PASSWORD);

  // =====================
  // SESSION CONFIGURATION
  // =====================
  const maxDuration = envToNumber(process.env.ANCHOR_SESSION_MAX_DURATION, 15);
  const idleTimeout = envToNumber(process.env.ANCHOR_SESSION_IDLE_TIMEOUT, 3);
  const initialUrl = envToStringOrUndefined(process.env.ANCHOR_INITIAL_URL);
  const liveViewReadOnly = envToBoolean(process.env.ANCHOR_LIVE_VIEW_READ_ONLY, false);

  // =====================
  // BROWSER CONFIGURATION
  // =====================
  const recordingActive = envToBoolean(process.env.ANCHOR_RECORDING_ACTIVE, false);
  const adblockActive = envToBoolean(process.env.ANCHOR_ADBLOCK_ACTIVE, true);
  const popupBlockerActive = envToBoolean(process.env.ANCHOR_POPUP_BLOCKER_ACTIVE, true);
  const headless = envToBoolean(process.env.ANCHOR_HEADLESS, false);
  const captchaSolver = envToBoolean(process.env.ANCHOR_CAPTCHA_SOLVER, false);
  const webBotAuth = envToBoolean(process.env.ANCHOR_WEB_BOT_AUTH, false);
  const fullscreen = envToBoolean(process.env.ANCHOR_FULLSCREEN, false);
  const p2pDownload = envToBoolean(process.env.ANCHOR_P2P_DOWNLOAD, false);
  const disableWebSecurity = envToBoolean(process.env.ANCHOR_DISABLE_WEB_SECURITY, false);

  // Viewport settings
  const viewportWidth = envToNumber(process.env.ANCHOR_VIEWPORT_WIDTH, 1920);
  const viewportHeight = envToNumber(process.env.ANCHOR_VIEWPORT_HEIGHT, 1080);

  // Profile settings
  const profileName = envToStringOrUndefined(process.env.ANCHOR_PROFILE_NAME);
  const profilePersist = envToBoolean(process.env.ANCHOR_PROFILE_PERSIST, false);

  // Extensions
  const extensions = envToStringArray(process.env.ANCHOR_EXTENSIONS);

  // =================
  // BUILD PROXY CONFIG
  // =================
  const proxyConfig: AnchorProxyConfig = {
    active: proxyActive,
  };

  if (proxyActive) {
    proxyConfig.type = proxyType;

    if (proxyType === 'custom') {
      // Custom proxy configuration
      if (proxyServer) {
        proxyConfig.server = proxyServer;
      }
      if (proxyUsername) {
        proxyConfig.username = proxyUsername;
      }
      if (proxyPassword) {
        proxyConfig.password = proxyPassword;
      }
    } else {
      // Anchor proxy with geolocation
      if (proxyCountry) {
        proxyConfig.country_code = proxyCountry.toLowerCase();
      }
      if (proxyRegion) {
        proxyConfig.region = proxyRegion.toLowerCase();
      }
      // City requires region to be set (per Anchor API docs)
      if (proxyCity && proxyRegion) {
        proxyConfig.city = proxyCity.toLowerCase();
      }
    }
  }

  // ===================
  // BUILD BROWSER CONFIG
  // ===================
  const browserConfig: AnchorSessionConfig['browser'] = {
    adblock: { active: adblockActive },
    headless: { active: headless },
    viewport: { width: viewportWidth, height: viewportHeight },
  };

  // Popup blocker (can work independently or with adblock)
  if (popupBlockerActive) {
    browserConfig.popup_blocker = { active: true };
  }

  // CAPTCHA solver requires proxy to be active (per Anchor API docs)
  if (captchaSolver) {
    if (proxyActive) {
      browserConfig.captcha_solver = { active: true };
    } else {
      console.warn('[AnchorBrowser] WARNING: CAPTCHA solver requires proxy to be active. Ignoring ANCHOR_CAPTCHA_SOLVER=true');
    }
  }

  // Cloudflare Web Bot Auth - identifies as verified Anchor Browser bot
  if (webBotAuth) {
    browserConfig.web_bot_auth = { active: true };
  }

  // Fullscreen mode
  if (fullscreen) {
    browserConfig.fullscreen = { active: true };
  }

  // P2P download
  if (p2pDownload) {
    browserConfig.p2p_download = { active: true };
  }

  // Disable web security (use with caution)
  if (disableWebSecurity) {
    browserConfig.disable_web_security = { active: true };
  }

  // Profile configuration
  if (profileName) {
    browserConfig.profile = {
      name: profileName,
      persist: profilePersist,
    };
  }

  // Extensions
  if (extensions && extensions.length > 0) {
    browserConfig.extensions = extensions;
  }

  // ====================
  // BUILD SESSION CONFIG
  // ====================
  const sessionConfig: AnchorSessionConfig['session'] = {
    proxy: proxyConfig,
    recording: { active: recordingActive },
    timeout: {
      max_duration: maxDuration,
      idle_timeout: idleTimeout,
    },
  };

  // Initial URL
  if (initialUrl) {
    sessionConfig.initial_url = initialUrl;
  }

  // Live view configuration
  if (liveViewReadOnly) {
    sessionConfig.live_view = { read_only: true };
  }

  // ===================
  // RETURN FINAL CONFIG
  // ===================
  const config: AnchorSessionConfig = {
    session: sessionConfig,
    browser: browserConfig,
  };

  return config;
}

function logConfiguration(config: AnchorSessionConfig): void {
  const debug = process.env.ANCHOR_DEBUG === 'true' || process.env.ANCHOR_DEBUG === '1';
  if (!debug) return;

  console.log('');
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║           ANCHOR BROWSER SESSION CONFIGURATION                 ║');
  console.log('╠════════════════════════════════════════════════════════════════╣');
  
  // Proxy settings
  console.log('║ PROXY SETTINGS:');
  console.log(`║   Status:       ${config.session.proxy.active ? '✓ ENABLED' : '✗ DISABLED'}`);
  if (config.session.proxy.active) {
    console.log(`║   Type:         ${config.session.proxy.type || 'anchor_residential'}`);
    if (config.session.proxy.type === 'custom') {
      console.log(`║   Server:       ${config.session.proxy.server || 'not set'}`);
      console.log(`║   Auth:         ${config.session.proxy.username ? 'configured' : 'none'}`);
    } else {
      if (config.session.proxy.country_code) {
        console.log(`║   Country:      ${config.session.proxy.country_code.toUpperCase()}`);
      }
      if (config.session.proxy.region) {
        console.log(`║   Region:       ${config.session.proxy.region}`);
      }
      if (config.session.proxy.city) {
        console.log(`║   City:         ${config.session.proxy.city}`);
      }
    }
  }
  
  console.log('╠────────────────────────────────────────────────────────────────╣');
  
  // Session settings
  console.log('║ SESSION SETTINGS:');
  console.log(`║   Max Duration: ${config.session.timeout.max_duration} minutes`);
  console.log(`║   Idle Timeout: ${config.session.timeout.idle_timeout} minutes`);
  console.log(`║   Recording:    ${config.session.recording.active ? '✓ ENABLED' : '✗ DISABLED'}`);
  if (config.session.initial_url) {
    console.log(`║   Initial URL:  ${config.session.initial_url}`);
  }
  if (config.session.live_view?.read_only) {
    console.log(`║   Live View:    READ-ONLY`);
  }
  
  console.log('╠────────────────────────────────────────────────────────────────╣');
  
  // Browser settings
  console.log('║ BROWSER SETTINGS:');
  console.log(`║   Adblock:      ${config.browser.adblock.active ? '✓ ENABLED' : '✗ DISABLED'}`);
  console.log(`║   Popup Block:  ${config.browser.popup_blocker?.active ? '✓ ENABLED' : '✗ DISABLED'}`);
  console.log(`║   Headless:     ${config.browser.headless.active ? '✓ ENABLED' : '✗ DISABLED'}`);
  console.log(`║   CAPTCHA:      ${config.browser.captcha_solver?.active ? '✓ ENABLED' : '✗ DISABLED'}`);
  console.log(`║   Web Bot Auth: ${config.browser.web_bot_auth?.active ? '✓ ENABLED' : '✗ DISABLED'}`);
  console.log(`║   Viewport:     ${config.browser.viewport?.width}x${config.browser.viewport?.height}`);
  
  if (config.browser.fullscreen?.active) {
    console.log(`║   Fullscreen:   ✓ ENABLED`);
  }
  if (config.browser.p2p_download?.active) {
    console.log(`║   P2P Download: ✓ ENABLED`);
  }
  if (config.browser.disable_web_security?.active) {
    console.log(`║   Web Security: ✗ DISABLED (CAUTION!)`);
  }
  if (config.browser.profile) {
    console.log(`║   Profile:      ${config.browser.profile.name} (persist: ${config.browser.profile.persist})`);
  }
  if (config.browser.extensions && config.browser.extensions.length > 0) {
    console.log(`║   Extensions:   ${config.browser.extensions.length} loaded`);
  }
  
  console.log('╚════════════════════════════════════════════════════════════════╝');
  console.log('');
}

class AnchorContextFactory implements BrowserContextFactory {
  async createContext(clientVersion?: { name: string; version: string; }): Promise<{ browserContext: playwright.BrowserContext, close: () => Promise<void> }> {
    const apiKey = process.env.ANCHOR_API_KEY;
    if (!apiKey) {
      throw new Error('Missing ANCHOR_API_KEY environment variable. Get your API key from https://app.anchorbrowser.io');
    }

    // Build configuration from environment variables
    const browserConfiguration = buildSessionConfig();
    
    // Log configuration if debug mode is enabled
    logConfiguration(browserConfiguration);

    const debug = process.env.ANCHOR_DEBUG === 'true' || process.env.ANCHOR_DEBUG === '1';

    // POST to Anchor API
    if (debug) {
      console.log('[AnchorBrowser] Creating session...');
    }

    let response;
    try {
      response = await axios.post(`https://api.anchorbrowser.io/v1/sessions`, browserConfiguration, {
        headers: {
          'anchor-api-key': apiKey,
          'Content-Type': 'application/json',
        },
      });
    } catch (error: any) {
      if (error.response) {
        const status = error.response.status;
        const message = error.response.data?.message || error.response.data?.error || JSON.stringify(error.response.data);
        throw new Error(`Anchor API error (${status}): ${message}`);
      }
      throw error;
    }

    const data = response.data?.data;
    if (!data || !data.id) {
      throw new Error('Session id not found in Anchor Browser API response.');
    }
    const sessionId = data.id;

    // Log session info if debug mode is enabled
    if (debug) {
      console.log(`[AnchorBrowser] ✓ Session created: ${sessionId}`);
      if (data.live_view_url) {
        console.log(`[AnchorBrowser] Live view URL: ${data.live_view_url}`);
      }
      if (data.cdp_url) {
        console.log(`[AnchorBrowser] CDP URL: ${data.cdp_url}`);
      }
    }

    // Connect to the remote browser using Playwright
    const cdpEndpoint = `wss://connect.anchorbrowser.io?apiKey=${apiKey}&sessionId=${sessionId}`;
    
    if (debug) {
      console.log('[AnchorBrowser] Connecting via CDP...');
    }

    const browser = await playwright.chromium.connectOverCDP(cdpEndpoint);
    const browserContext = browser.contexts()[0];

    if (debug) {
      console.log('[AnchorBrowser] ✓ Connected successfully');
    }

    const close = async () => {
      if (debug) {
        console.log('[AnchorBrowser] Closing session...');
      }
      await browserContext.close().catch(() => {});
      await browser.close().catch(() => {});
      if (debug) {
        console.log('[AnchorBrowser] ✓ Session closed');
      }
    };

    return { browserContext, close };
  }
}
