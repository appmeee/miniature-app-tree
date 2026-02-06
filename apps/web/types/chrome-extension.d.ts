// Chrome extension API types for AppMeee Connector extension

declare global {
  interface Window {
    chrome?: {
      runtime?: {
        sendMessage: (
          extensionId: string,
          message: { type: string; nonce?: string },
          callback: (response: ChromeExtensionResponse) => void,
        ) => void;
        lastError?: { message: string };
      };
    };
  }
}

export interface ChromeExtensionResponse {
  success: boolean;
  token?: string;
  cookie?: string; // Slack-specific
  version?: string;
  error?: string;
}

export {};
