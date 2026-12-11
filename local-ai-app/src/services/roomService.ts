import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';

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

class RoomRealtimeClient {
  private client: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private clientId = `u-${Math.random().toString(36).slice(2, 8)}`;

  connectSupabase(
    supabaseUrl: string,
    supabaseAnonKey: string,
    roomCode: string,
    senderName: string,
    callbacks: RoomCallbacks
  ): void {
    this.disconnect();

    const cleanUrl = supabaseUrl.trim();
    const cleanKey = supabaseAnonKey.trim();
    const cleanRoom = roomCode.trim().toUpperCase();
    const cleanName = senderName.trim() || 'User';

    if (!cleanUrl || !cleanKey) {
      callbacks.onError('Isi Supabase Project URL dan Anon Key terlebih dahulu.');
      return;
    }

    const client = createClient(cleanUrl, cleanKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    this.client = client;

    const channel = client.channel(`jarvis-room-${cleanRoom}`, {
      config: {
        broadcast: { self: true },
        presence: { key: `${cleanName}-${this.clientId}` },
      },
    });
    this.channel = channel;

    channel
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        if (!payload) return;
        callbacks.onMessage({
          id: String(payload.id || Date.now()),
          type: 'chat',
          sender: String(payload.sender || 'User'),
          isJarvis: Boolean(payload.isJarvis),
          text: String(payload.text || ''),
          timestamp: Number(payload.timestamp || Date.now()),
        });
      })
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const total = Object.keys(state).length;
        callbacks.onMemberCount(Math.max(total, 1));
      })
      .on('presence', { event: 'join' }, ({ newPresences }) => {
        for (const p of newPresences as any[]) {
          if (p?.name) {
            callbacks.onMessage({
              id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              type: 'system',
              sender: 'System',
              text: `${p.name} bergabung ke room.`,
              timestamp: Date.now(),
            });
          }
        }
      })
      .on('presence', { event: 'leave' }, ({ leftPresences }) => {
        for (const p of leftPresences as any[]) {
          if (p?.name) {
            callbacks.onMessage({
              id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              type: 'system',
              sender: 'System',
              text: `${p.name} keluar dari room.`,
              timestamp: Date.now(),
            });
          }
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ name: cleanName, online_at: Date.now() });
          callbacks.onOpen();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          callbacks.onError('Gagal terhubung ke Supabase Realtime. Cek URL dan Anon Key.');
        } else if (status === 'CLOSED') {
          callbacks.onClose();
        }
      });
  }

  sendMessage(sender: string, text: string, isJarvis = false): void {
    if (!this.channel) return;
    void this.channel.send({
      type: 'broadcast',
      event: 'chat',
      payload: {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender,
        isJarvis,
        text,
        timestamp: Date.now(),
      },
    });
  }

  disconnect(): void {
    if (this.channel && this.client) {
      void this.client.removeChannel(this.channel);
    }
    this.channel = null;
    this.client = null;
  }
}

export const roomService = new RoomRealtimeClient();
