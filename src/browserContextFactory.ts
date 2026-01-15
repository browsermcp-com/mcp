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
 * Environment Variable Configuration for AnchorBrowser Sessions
 * 
 * ANCHOR_API_KEY              - (Required) Your AnchorBrowser API key
 * 
 * Proxy Settings:
 * ANCHOR_PROXY_ACTIVE         - Enable/disable proxy (default: "false")
 * ANCHOR_PROXY_TYPE           - Proxy type: "anchor_residential", "anchor_datacenter", "custom" (default: "anchor_residential")
 * ANCHOR_PROXY_COUNTRY        - ISO country code for geo-targeting, e.g., "us", "gb", "de" (optional)
 * ANCHOR_PROXY_REGION         - Region code, e.g., "ca" for California (optional, requires country)
 * ANCHOR_PROXY_CITY           - City name, e.g., "los-angeles" (optional, requires region)
 * 
 * Session Settings:
 * ANCHOR_SESSION_MAX_DURATION - Maximum session duration in minutes (default: "15")
 * ANCHOR_SESSION_IDLE_TIMEOUT - Idle timeout in minutes (default: "3")
 * 
 * Browser Settings:
 * ANCHOR_RECORDING_ACTIVE     - Enable/disable session recording (default: "false")
 * ANCHOR_ADBLOCK_ACTIVE       - Enable/disable ad blocking (default: "true")
 * ANCHOR_POPUP_BLOCKER_ACTIVE - Enable/disable popup/cookie banner blocking (default: "true")
 * ANCHOR_HEADLESS             - Enable/disable headless mode (default: "false")
 * ANCHOR_CAPTCHA_SOLVER       - Enable/disable CAPTCHA solver (default: "false")
 * 
 * Viewport Settings:
 * ANCHOR_VIEWPORT_WIDTH       - Viewport width in pixels (default: "1920")
 * ANCHOR_VIEWPORT_HEIGHT      - Viewport height in pixels (default: "1080")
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

interface AnchorSessionConfig {
  session: {
    proxy: {
      active: boolean;
      type?: string;
      country_code?: string;
      region?: string;
      city?: string;
    };
    recording: {
      active: boolean;
    };
    timeout: {
      max_duration: number;
      idle_timeout: number;
    };
  };
  browser: {
    adblock: {
      active: boolean;
    };
    popup_blocker?: {
      active: boolean;
    };
    headless: {
      active: boolean;
    };
    captcha_solver?: {
      active: boolean;
    };
    viewport?: {
      width: number;
      height: number;
    };
  };
}

function buildSessionConfig(): AnchorSessionConfig {
  // Proxy configuration - DISABLED by default for stability
  const proxyActive = envToBoolean(process.env.ANCHOR_PROXY_ACTIVE, false);
  const proxyType = envToString(process.env.ANCHOR_PROXY_TYPE, 'anchor_residential');
  const proxyCountry = process.env.ANCHOR_PROXY_COUNTRY?.trim();
  const proxyRegion = process.env.ANCHOR_PROXY_REGION?.trim();
  const proxyCity = process.env.ANCHOR_PROXY_CITY?.trim();

  // Session timeout configuration
  const maxDuration = envToNumber(process.env.ANCHOR_SESSION_MAX_DURATION, 15);
  const idleTimeout = envToNumber(process.env.ANCHOR_SESSION_IDLE_TIMEOUT, 3);

  // Browser feature flags
  const recordingActive = envToBoolean(process.env.ANCHOR_RECORDING_ACTIVE, false);
  const adblockActive = envToBoolean(process.env.ANCHOR_ADBLOCK_ACTIVE, true);
  const popupBlockerActive = envToBoolean(process.env.ANCHOR_POPUP_BLOCKER_ACTIVE, true);
  const headless = envToBoolean(process.env.ANCHOR_HEADLESS, false);
  const captchaSolver = envToBoolean(process.env.ANCHOR_CAPTCHA_SOLVER, false);

  // Viewport configuration
  const viewportWidth = envToNumber(process.env.ANCHOR_VIEWPORT_WIDTH, 1920);
  const viewportHeight = envToNumber(process.env.ANCHOR_VIEWPORT_HEIGHT, 1080);

  // Build proxy config
  const proxyConfig: AnchorSessionConfig['session']['proxy'] = {
    active: proxyActive,
  };

  // Only add proxy details if proxy is active
  if (proxyActive) {
    proxyConfig.type = proxyType;
    if (proxyCountry) {
      proxyConfig.country_code = proxyCountry;
    }
    if (proxyRegion) {
      proxyConfig.region = proxyRegion;
    }
    if (proxyCity && proxyRegion) {
      // City requires region to be set
      proxyConfig.city = proxyCity;
    }
  }

  // Build browser config
  const browserConfig: AnchorSessionConfig['browser'] = {
    adblock: { active: adblockActive },
    headless: { active: headless },
    viewport: { width: viewportWidth, height: viewportHeight },
  };

  // Add popup blocker if adblock is active (required dependency)
  if (adblockActive) {
    browserConfig.popup_blocker = { active: popupBlockerActive };
  }

  // Add captcha solver if enabled (requires proxy to be active)
  if (captchaSolver && proxyActive) {
    browserConfig.captcha_solver = { active: true };
  }

  const config: AnchorSessionConfig = {
    session: {
      proxy: proxyConfig,
      recording: { active: recordingActive },
      timeout: {
        max_duration: maxDuration,
        idle_timeout: idleTimeout,
      },
    },
    browser: browserConfig,
  };

  return config;
}

function logConfiguration(config: AnchorSessionConfig): void {
  const debug = process.env.ANCHOR_DEBUG === 'true' || process.env.ANCHOR_DEBUG === '1';
  if (!debug) return;

  console.log('[AnchorBrowser] Session Configuration:');
  console.log(`  Proxy: ${config.session.proxy.active ? 'ENABLED' : 'DISABLED'}`);
  if (config.session.proxy.active) {
    console.log(`    Type: ${config.session.proxy.type}`);
    if (config.session.proxy.country_code) {
      console.log(`    Country: ${config.session.proxy.country_code}`);
    }
    if (config.session.proxy.region) {
      console.log(`    Region: ${config.session.proxy.region}`);
    }
    if (config.session.proxy.city) {
      console.log(`    City: ${config.session.proxy.city}`);
    }
  }
  console.log(`  Recording: ${config.session.recording.active ? 'ENABLED' : 'DISABLED'}`);
  console.log(`  Timeout: max_duration=${config.session.timeout.max_duration}min, idle=${config.session.timeout.idle_timeout}min`);
  console.log(`  Adblock: ${config.browser.adblock.active ? 'ENABLED' : 'DISABLED'}`);
  console.log(`  Popup Blocker: ${config.browser.popup_blocker?.active ? 'ENABLED' : 'DISABLED'}`);
  console.log(`  Headless: ${config.browser.headless.active ? 'ENABLED' : 'DISABLED'}`);
  console.log(`  CAPTCHA Solver: ${config.browser.captcha_solver?.active ? 'ENABLED' : 'DISABLED'}`);
  console.log(`  Viewport: ${config.browser.viewport?.width}x${config.browser.viewport?.height}`);
}

class AnchorContextFactory implements BrowserContextFactory {
  async createContext(clientVersion?: { name: string; version: string; }): Promise<{ browserContext: playwright.BrowserContext, close: () => Promise<void> }> {
    const apiKey = process.env.ANCHOR_API_KEY;
    if (!apiKey) {
      throw new Error('Missing ANCHOR_API_KEY environment variable.');
    }

    // Build configuration from environment variables
    const browserConfiguration = buildSessionConfig();
    
    // Log configuration if debug mode is enabled
    logConfiguration(browserConfiguration);

    // POST to Anchor API
    const response = await axios.post(`https://api.anchorbrowser.io/v1/sessions`, browserConfiguration, {
      headers: {
        'anchor-api-key': apiKey,
        'Content-Type': 'application/json',
      },
    });

    const data = response.data?.data;
    if (!data || !data.id) {
      throw new Error('Session id not found in Anchor Browser API response.');
    }
    const sessionId = data.id;

    // Log session info if debug mode is enabled
    if (process.env.ANCHOR_DEBUG === 'true' || process.env.ANCHOR_DEBUG === '1') {
      console.log(`[AnchorBrowser] Session created: ${sessionId}`);
      if (data.live_view_url) {
        console.log(`[AnchorBrowser] Live view: ${data.live_view_url}`);
      }
    }

    // Connect to the remote browser using Playwright
    const cdpEndpoint = `wss://connect.anchorbrowser.io?apiKey=${apiKey}&sessionId=${sessionId}`;
    const browser = await playwright.chromium.connectOverCDP(cdpEndpoint);
    const browserContext = browser.contexts()[0];
    const close = async () => {
      await browserContext.close().catch(() => {});
      await browser.close().catch(() => {});
    };
    return { browserContext, close };
  }
}
