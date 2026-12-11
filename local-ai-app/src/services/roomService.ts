export interface RoomMessage {
  id: string;
  type: 'chat' | 'system';
  sender: string;
  isJarvis?: boolean;
  text: string;
  timestamp: number;
}

export interface RoomCallbacks {
  onOpen: () => void;
  onMessage: (msg: RoomMessage) => void;
  onMemberCount: (count: number) => void;
  onError: (errMsg: string) => void;
  onClose: () => void;
}

class RoomRelayClient {
  private ws: WebSocket | null = null;

  connect(
    serverUrl: string,
    roomCode: string,
    senderName: string,
    callbacks: RoomCallbacks
  ): void {
    this.disconnect();

    const ws = new WebSocket(serverUrl.trim());
    this.ws = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'join',
          roomCode: roomCode.trim().toUpperCase(),
          sender: senderName.trim() || 'User',
        })
      );
      callbacks.onOpen();
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data));
        if (data.type === 'room_info') {
          callbacks.onMemberCount(Number(data.memberCount || 1));
          return;
        }
        if (data.type === 'chat' || data.type === 'system') {
          callbacks.onMessage({
            id: String(data.id || Date.now()),
            type: data.type,
            sender: String(data.sender || 'System'),
            isJarvis: Boolean(data.isJarvis),
            text: String(data.text || ''),
            timestamp: Number(data.timestamp || Date.now()),
          });
        }
      } catch {
        // Ignore malformed payloads
      }
    };

    ws.onerror = () => {
      callbacks.onError('Gagal terhubung ke server room. Pastikan URL relay aktif.');
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
      }
      callbacks.onClose();
    };
  }

  sendMessage(sender: string, text: string, isJarvis = false): void {
    if (!this.ws || this.ws.readyState !== 1) return;
    this.ws.send(
      JSON.stringify({
        type: 'chat',
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender,
        isJarvis,
        text,
        timestamp: Date.now(),
      })
    );
  }

  disconnect(): void {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close errors
      }
      this.ws = null;
    }
  }
}

export const roomService = new RoomRelayClient();

