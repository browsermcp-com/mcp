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

import { z } from 'zod';
import { defineTool } from './tool.js';

/**
 * Credential storage for automatic website login.
 *
 * Configure via environment variables:
 *
 * ANCHOR_CREDENTIALS - JSON object mapping domains to credentials
 * Example:
 * {
 *   "cloud.iboss.com": {
 *     "username": "myuser@company.com",
 *     "password": "mypassword"
 *   },
 *   "example.com": {
 *     "username": "user",
 *     "password": "pass"
 *   }
 * }
 *
 * Set in Railway as a single-line JSON string.
 */

interface Credential {
  username: string;
  password: string;
  notes?: string;
}

interface CredentialStore {
  [domain: string]: Credential;
}

function getCredentialStore(): CredentialStore {
  const credentialsJson = process.env.ANCHOR_CREDENTIALS;
  if (!credentialsJson) {
    return {};
  }

  try {
    return JSON.parse(credentialsJson);
  } catch (error) {
    console.error('[AnchorBrowser] Failed to parse ANCHOR_CREDENTIALS JSON:', error);
    return {};
  }
}

function findCredentialsForUrl(url: string): { domain: string; credentials: Credential } | null {
  const store = getCredentialStore();

  // Extract hostname from URL
  let hostname: string;
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    // Maybe it's just a domain name
    hostname = url.toLowerCase();
  }

  // Try exact match first
  if (store[hostname]) {
    return { domain: hostname, credentials: store[hostname] };
  }

  // Try matching subdomains (e.g., "cloud.iboss.com" matches for "app.cloud.iboss.com")
  for (const domain of Object.keys(store)) {
    if (hostname.endsWith(domain) || hostname.endsWith('.' + domain)) {
      return { domain, credentials: store[domain] };
    }
  }

  // Try partial match (e.g., "iboss" matches "cloud.iboss.com")
  for (const domain of Object.keys(store)) {
    if (hostname.includes(domain.split('.')[0])) {
      return { domain, credentials: store[domain] };
    }
  }

  return null;
}

const getCredentials = defineTool({
  capability: 'core',

  schema: {
    name: 'anchor_get_credentials',
    title: 'Get stored credentials',
    description: `Get stored login credentials for a website. Use this tool when you encounter a login page and need credentials to authenticate. The tool will return the username and password for the matching domain if configured. Always check for stored credentials before asking the user for login information.`,
    inputSchema: z.object({
      url: z.string().describe('The URL or domain to get credentials for (e.g., "https://cloud.iboss.com" or "cloud.iboss.com")'),
    }),
    type: 'readOnly',
  },

  handle: async (context, params, response) => {
    const result = findCredentialsForUrl(params.url);

    if (result) {
      response.addResult([
        `Found credentials for domain: ${result.domain}`,
        `Username: ${result.credentials.username}`,
        `Password: ${result.credentials.password}`,
        result.credentials.notes ? `Notes: ${result.credentials.notes}` : '',
        '',
        'Use these credentials with the browser_type tool to fill in the login form.',
      ].filter(Boolean).join('\n'));
    } else {
      const store = getCredentialStore();
      const configuredDomains = Object.keys(store);

      if (configuredDomains.length === 0) {
        response.addResult([
          `No credentials found for: ${params.url}`,
          '',
          'No credentials are configured. To add credentials, set the ANCHOR_CREDENTIALS environment variable.',
          'Example format (JSON):',
          '{"cloud.iboss.com": {"username": "user@example.com", "password": "yourpassword"}}',
        ].join('\n'));
      } else {
        response.addResult([
          `No credentials found for: ${params.url}`,
          '',
          `Credentials are configured for these domains: ${configuredDomains.join(', ')}`,
          '',
          'If this is a login page, you may need to ask the user for credentials.',
        ].join('\n'));
      }
    }
  },
});

const listCredentialDomains = defineTool({
  capability: 'core',

  schema: {
    name: 'anchor_list_credential_domains',
    title: 'List configured credential domains',
    description: 'List all domains that have stored credentials configured. Use this to check what sites have automatic login available.',
    inputSchema: z.object({}),
    type: 'readOnly',
  },

  handle: async (context, params, response) => {
    const store = getCredentialStore();
    const domains = Object.keys(store);

    if (domains.length === 0) {
      response.addResult([
        'No credential domains configured.',
        '',
        'To add credentials, set the ANCHOR_CREDENTIALS environment variable with JSON:',
        '{"domain.com": {"username": "user", "password": "pass"}}',
      ].join('\n'));
    } else {
      response.addResult([
        'Configured credential domains:',
        ...domains.map(d => `  - ${d}`),
        '',
        'Use anchor_get_credentials with a URL to retrieve credentials for a specific site.',
      ].join('\n'));
    }
  },
});

export default [
  getCredentials,
  listCredentialDomains,
];
