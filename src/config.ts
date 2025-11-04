// Client configuration
export const config = {
  // WebSocket server URL - auto-detects based on current page URL
  wsUrl: getWebSocketUrl(),
};

function getWebSocketUrl(): string {
  // Auto-detect based on current page location
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host; // includes port if specified

  // If we're on the same server, use same host
  // Railway deployment: page served from same server as WebSocket
  return `${protocol}//${host}`;
}
