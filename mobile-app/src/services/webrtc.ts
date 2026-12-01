/**
 * WebRTC Publisher for Expo Development Build (`react-native-webrtc`).
 * Note: Expo Go does NOT include native WebRTC modules; build with `eas build --profile development`
 * or `npx expo run:android`.
 */

export class MobileWebRtcPublisher {
  private ws: WebSocket | null = null;
  private pc: unknown = null;
  private localStream: unknown = null;

  constructor(
    private backendUrl: string,
    private sessionId: string,
    private onStatus: (status: 'CONNECTING' | 'STREAMING' | 'DISCONNECTED' | 'ERROR', detail?: string) => void
  ) {}

  async start(): Promise<void> {
    this.onStatus('CONNECTING');
    let webrtc: {
      RTCPeerConnection: new (cfg: unknown) => {
        addTrack: (track: unknown, stream: unknown) => void;
        createOffer: () => Promise<{ sdp: string; type: string }>;
        setLocalDescription: (desc: unknown) => Promise<void>;
        setRemoteDescription: (desc: unknown) => Promise<void>;
        localDescription: { sdp: string; type: string } | null;
        connectionState: string;
        onconnectionstatechange: (() => void) | null;
        close: () => void;
      };
      RTCSessionDescription: new (init: { sdp: string; type: string }) => unknown;
      mediaDevices: {
        getUserMedia: (constraints: unknown) => Promise<{
          getTracks: () => Array<{ stop: () => void }>;
        }>;
      };
    };

    try {
      // Dynamic require so Expo Go / TypeScript check does not crash if native module isn't linked yet
      webrtc = require('react-native-webrtc');
    } catch {
      this.onStatus(
        'ERROR',
        'react-native-webrtc native module not found. Build an Expo Development Build (expo-dev-client).'
      );
      return;
    }

    const cleanHttp = this.backendUrl.replace(/\/+$/, '');
    let iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
    try {
      const iceRes = await fetch(`${cleanHttp}/api/webrtc/ice-servers`);
      if (iceRes.ok) {
        const json = await iceRes.json();
        if (json.iceServers?.length) iceServers = json.iceServers;
      }
    } catch {
      // Use default STUN
    }

    try {
      const stream = await webrtc.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'environment',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 15 },
        },
      });
      this.localStream = stream;

      const wsUrl = `${cleanHttp.replace(/^http/, 'ws')}/ws/webrtc/publisher/${encodeURIComponent(this.sessionId)}`;
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = async () => {
        const pc = new webrtc.RTCPeerConnection({ iceServers });
        this.pc = pc;

        stream.getTracks().forEach((track) => pc.addTrack(track, stream));

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'connected') {
            this.onStatus('STREAMING');
          } else if (['failed', 'disconnected', 'closed'].includes(pc.connectionState)) {
            this.onStatus('DISCONNECTED');
          }
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        if (this.ws?.readyState === WebSocket.OPEN && pc.localDescription) {
          this.ws.send(
            JSON.stringify({
              type: 'offer',
              sdp: pc.localDescription.sdp,
              sdpType: pc.localDescription.type,
            })
          );
        }
      };

      this.ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'answer' && this.pc) {
            const pc = this.pc as { setRemoteDescription: (d: unknown) => Promise<void> };
            await pc.setRemoteDescription(
              new webrtc.RTCSessionDescription({ sdp: msg.sdp, type: msg.type })
            );
          } else if (msg.type === 'error') {
            this.onStatus('ERROR', msg.detail);
          }
        } catch {
          this.onStatus('ERROR', 'Invalid WebRTC signaling response');
        }
      };

      this.ws.onerror = () => this.onStatus('ERROR', 'WebRTC signaling socket error');
      this.ws.onclose = () => this.onStatus('DISCONNECTED');
    } catch (err) {
      this.onStatus('ERROR', err instanceof Error ? err.message : 'Camera stream failed');
    }
  }

  stop(): void {
    if (this.localStream) {
      const stream = this.localStream as { getTracks: () => Array<{ stop: () => void }> };
      stream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    if (this.pc) {
      (this.pc as { close: () => void }).close();
      this.pc = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
