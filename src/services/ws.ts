import { WS_BASE_URL } from './api';

export interface TelemetryEvent {
  type:
    | 'SIGNAL_UPDATED'
    | 'DEVICE_HEARTBEAT'
    | 'CAMERA_SESSION_UPDATED'
    | 'TRACK_DETECTION'
    | 'TRAIN_TRACKING'
    | 'COLLISION_ANALYSIS'
    | 'GATE_TELEMETRY'
    | 'ALERT_CREATED'
    | 'ALERT_ACKNOWLEDGED';
  timestamp: string;
  payload: unknown;
}

export class TelemetryWebSocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private closedManually = false;
  private reconnectAttempts = 0;

  constructor(
    private onStatusChange: (status: 'CONNECTED' | 'CONNECTING' | 'OFFLINE' | 'ERROR') => void,
    private onEvent: (event: TelemetryEvent) => void
  ) {}

  connect() {
    this.closedManually = false;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.onStatusChange('CONNECTING');
    try {
      const token = localStorage.getItem('railmonitor_token');
      const url = token ? `${WS_BASE_URL}?token=${encodeURIComponent(token)}` : WS_BASE_URL;
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.onStatusChange('CONNECTED');
      };

      this.ws.onmessage = (msg) => {
        try {
          const parsed = JSON.parse(msg.data) as TelemetryEvent;
          this.onEvent(parsed);
        } catch {
          // Ignore malformed frame
        }
      };

      this.ws.onerror = () => {
        this.onStatusChange('ERROR');
      };

      this.ws.onclose = () => {
        this.ws = null;
        this.onStatusChange('OFFLINE');
        if (!this.closedManually) {
          this.scheduleReconnect();
        }
      };
    } catch {
      this.onStatusChange('OFFLINE');
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer !== null) return;
    const delayMs = Math.min(3000 * Math.pow(2, this.reconnectAttempts), 30000);
    this.reconnectAttempts += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.closedManually) {
        this.connect();
      }
    }, delayMs);
  }

  disconnect() {
    this.closedManually = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
