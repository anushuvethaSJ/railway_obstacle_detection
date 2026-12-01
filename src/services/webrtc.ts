import { API_BASE_URL } from './api';

function getWsBaseUrl(): string {
  const wsEnv = import.meta.env.VITE_WS_URL as string | undefined;
  if (wsEnv) {
    return wsEnv.replace(/\/ws\/telemetry\/?$/, '');
  }
  return API_BASE_URL.replace(/^http/, 'ws');
}

export class WebRtcViewerClient {
  private pc: RTCPeerConnection | null = null;
  private ws: WebSocket | null = null;

  constructor(
    private sessionId: string,
    private onStream: (stream: MediaStream) => void,
    private onStatus: (status: 'CONNECTING' | 'LIVE' | 'DISCONNECTED' | 'ERROR', detail?: string) => void
  ) {}

  async start(): Promise<void> {
    this.onStatus('CONNECTING');
    let iceServers: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

    try {
      const res = await fetch(`${API_BASE_URL}/api/webrtc/ice-servers`);
      if (res.ok) {
        const data = (await res.json()) as { iceServers: RTCIceServer[] };
        if (data.iceServers?.length) iceServers = data.iceServers;
      }
    } catch {
      // Fallback to default STUN
    }

    const wsUrl = `${getWsBaseUrl()}/ws/webrtc/viewer/${encodeURIComponent(this.sessionId)}`;
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = async () => {
      this.pc = new RTCPeerConnection({ iceServers });
      this.pc.addTransceiver('video', { direction: 'recvonly' });

      this.pc.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          this.onStream(event.streams[0]);
          this.onStatus('LIVE');
        }
      };

      this.pc.onconnectionstatechange = () => {
        if (!this.pc) return;
        if (this.pc.connectionState === 'connected') {
          this.onStatus('LIVE');
        } else if (['failed', 'disconnected', 'closed'].includes(this.pc.connectionState)) {
          this.onStatus('DISCONNECTED');
        }
      };

      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);

      // Wait briefly for ICE gathering to complete (non-trickle SDP)
      await new Promise<void>((resolve) => {
        if (!this.pc || this.pc.iceGatheringState === 'complete') {
          resolve();
          return;
        }
        const timer = window.setTimeout(resolve, 1500);
        this.pc.onicegatheringstatechange = () => {
          if (this.pc?.iceGatheringState === 'complete') {
            clearTimeout(timer);
            resolve();
          }
        };
      });

      if (this.ws?.readyState === WebSocket.OPEN && this.pc.localDescription) {
        this.ws.send(
          JSON.stringify({
            type: 'offer',
            sdp: this.pc.localDescription.sdp,
            sdpType: this.pc.localDescription.type,
          })
        );
      }
    };

    this.ws.onmessage = async (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'answer' && this.pc) {
          await this.pc.setRemoteDescription(
            new RTCSessionDescription({ sdp: msg.sdp, type: msg.type })
          );
        } else if (msg.type === 'error') {
          this.onStatus('ERROR', msg.detail);
        }
      } catch {
        this.onStatus('ERROR', 'Invalid signaling message');
      }
    };

    this.ws.onerror = () => this.onStatus('ERROR', 'Signaling connection error');
    this.ws.onclose = () => this.onStatus('DISCONNECTED');
  }

  stop(): void {
    if (this.pc) {
      this.pc.close();
      this.pc = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
