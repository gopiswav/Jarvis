import { Linking, Platform } from 'react-native';
import { findContactPhoneByName } from './contactsService';

export interface ActionResult {
  handled: boolean;
  reply: string;
  actionLabel?: string;
}

async function openExternalUrl(url: string): Promise<void> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  await Linking.openURL(url);
}

function normalizeIndoPhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

/**
 * Detects natural text/voice commands for YouTube, WhatsApp, Maps, Google, and Phone calls (by number or contact name).
 */
export async function tryExecuteAppCommand(input: string): Promise<ActionResult> {
  const text = input.trim();
  if (!text) return { handled: false, reply: '' };

  // 1. YouTube: "buka youtube", "putar lagu X di youtube", "cari X di youtube", "youtube X"
  const ytMatch =
    text.match(
      /^(?:jarvis[,\s]+)?(?:tolong\s+)?(?:buka|putar|play|cari|search|nonton)\s*(?:di\s+)?youtube(?:\s+(?:tentang|lagu|video)?\s*(.+))?$/i
    ) ||
    text.match(
      /^(?:jarvis[,\s]+)?(?:tolong\s+)?(?:putar|play|cari|search|nonton)\s+(.+?)\s+(?:di|on|ke)\s+youtube$/i
    );

  if (ytMatch || /^youtube\b/i.test(text)) {
    const query = (ytMatch?.[1] ?? text.replace(/^youtube\s*/i, '')).trim();
    const url = query
      ? `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`
      : 'https://www.youtube.com';

    await openExternalUrl(url);
    return {
      handled: true,
      actionLabel: 'Action: YouTube',
      reply: query
        ? `Siap Boss, membuka YouTube untuk mencari "${query}".`
        : 'Siap Boss, membuka YouTube.',
    };
  }

  // 2. WhatsApp: "kirim wa ke Budi bilang halo", "kirim wa ke 0812... bilang halo", "buka whatsapp pesan halo"
  const isWaCommand =
    /^(?:jarvis[,\s]+)?(?:tolong\s+)?(?:buka|kirim|chat)\s+(?:wa|whatsapp)\b/i.test(text) ||
    /^(?:wa|whatsapp)\s+/i.test(text);

  if (isWaCommand) {
    const phoneMatch = text.match(/(\+?\d[\d\s-]{7,16}\d)/);
    let phone = phoneMatch ? normalizeIndoPhone(phoneMatch[1]) : '';
    let contactDisplayName = '';

    const msgMatch = text.match(/(?:bilang|pesan|isi|text|tulis|:)\s+(.+)$/i);
    const message = msgMatch?.[1]?.trim() ?? '';

    if (!phone) {
      const targetNameMatch = text.match(
        /(?:wa|whatsapp)\s+(?:ke\s+)?([a-zA-Z\s]{2,30}?)(?:\s+(?:bilang|pesan|isi|text|tulis|:)|$)/i
      );
      const targetName = targetNameMatch?.[1]?.trim();
      if (targetName) {
        try {
          const contact = await findContactPhoneByName(targetName);
          if (contact) {
            phone = normalizeIndoPhone(contact.phoneNumber);
            contactDisplayName = contact.name;
          }
        } catch (err: any) {
          return {
            handled: true,
            actionLabel: 'Action: WhatsApp',
            reply: err?.message ?? 'Tidak bisa mengakses kontak.',
          };
        }
      }
    }

    const params = message ? `?text=${encodeURIComponent(message)}` : '';
    const url = phone ? `https://wa.me/${phone}${params}` : `https://wa.me/${params}`;

    await openExternalUrl(url);
    return {
      handled: true,
      actionLabel: 'Action: WhatsApp',
      reply: phone
        ? `Siap Boss, membuka WhatsApp ke ${contactDisplayName || phone}${
            message ? ` dengan pesan "${message}"` : ''
          }. Tinggal tekan kirim di WhatsApp.`
        : `Siap Boss, membuka WhatsApp${
            message ? ` dengan pesan "${message}"` : ''
          }. Tinggal pilih kontaknya di WhatsApp.`,
    };
  }

  // 3. Google Maps: "rute tangerang ke jakarta google maps", "arah ke gambir di maps", "cari kopi di maps", "buka maps"
  const mentionsMaps = /\b(?:google\s+)?maps\b/i.test(text) || /^(?:jarvis[,\s]+)?(?:tolong\s+)?(?:rute|arah(?:kan)?)\b/i.test(text);
  if (mentionsMaps) {
    const cleaned = text
      .replace(/^(?:jarvis[,\s]+)?(?:tolong\s+)?/i, '')
      .replace(/\s*(?:di|ke|pakai|lewat|menggunakan)?\s*(?:google\s+)?maps$/i, '')
      .replace(/^(?:buka|open|cari|search|rute|arah(?:kan)?|petunjuk arah)\s*/i, '')
      .trim();

    // Check for "dari A ke B" or "A ke B" route pattern
    const dirMatch =
      cleaned.match(/^dari\s+(.+?)\s+ke\s+(.+)$/i) ||
      cleaned.match(/^(.+?)\s+ke\s+(.+)$/i);

    if (dirMatch) {
      const origin = dirMatch[1].trim();
      const destination = dirMatch[2].trim();
      // If origin is empty or "ke X", origin is current GPS location
      if (!origin || /^sini|lokasi saya|current location$/i.test(origin)) {
        const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
        await openExternalUrl(url);
        return {
          handled: true,
          actionLabel: 'Action: Google Maps',
          reply: `Siap Boss, membuka rute Google Maps menuju "${destination}".`,
        };
      }
      const url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
        origin
      )}&destination=${encodeURIComponent(destination)}`;
      await openExternalUrl(url);
      return {
        handled: true,
        actionLabel: 'Action: Google Maps',
        reply: `Siap Boss, membuka rute Google Maps dari "${origin}" ke "${destination}".`,
      };
    }

    const destOnly = cleaned.replace(/^ke\s+/i, '').trim();
    const isRouteIntent = /\b(?:rute|arah|direction)\b/i.test(text);
    const url = destOnly
      ? isRouteIntent
        ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destOnly)}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destOnly)}`
      : 'https://www.google.com/maps';

    await openExternalUrl(url);
    return {
      handled: true,
      actionLabel: 'Action: Google Maps',
      reply: destOnly
        ? `Siap Boss, membuka Google Maps untuk "${destOnly}".`
        : 'Siap Boss, membuka Google Maps.',
    };
  }

  // 4. Google Search: "cari di google ...", "buka google ..."
  const googleMatch =
    text.match(
      /^(?:jarvis[,\s]+)?(?:tolong\s+)?(?:buka|cari|search)\s+(.+?)\s+(?:di|on)\s+google$/i
    ) ||
    text.match(
      /^(?:jarvis[,\s]+)?(?:tolong\s+)?(?:buka\s+)?google(?:\s+(?:tentang|cari)?\s*(.+))?$/i
    );

  if (googleMatch) {
    const query = (googleMatch[1] ?? '').trim();
    const url = query
      ? `https://www.google.com/search?q=${encodeURIComponent(query)}`
      : 'https://www.google.com';

    await openExternalUrl(url);
    return {
      handled: true,
      actionLabel: 'Action: Google',
      reply: query
        ? `Siap Boss, membuka Google untuk mencari "${query}".`
        : 'Siap Boss, membuka Google.',
    };
  }

  // 5. Phone Dialer by number OR contact name: "telepon 0812...", "telepon Budi", "call Mama"
  const callMatch = text.match(
    /^(?:jarvis[,\s]+)?(?:tolong\s+)?(?:telepon|telpon|telfon|hubungi|call)\s+(.+)$/i
  );
  if (callMatch) {
    const target = callMatch[1].trim();
    const isNumber = /^\+?[\d\s-]{6,}$/.test(target);

    if (isNumber) {
      const num = target.replace(/[^\d+]/g, '');
      await openExternalUrl(`tel:${num}`);
      return {
        handled: true,
        actionLabel: 'Action: Phone',
        reply: `Siap Boss, menghubungi ${num}.`,
      };
    }

    try {
      const contact = await findContactPhoneByName(target);
      if (!contact) {
        return {
          handled: true,
          actionLabel: 'Action: Contacts',
          reply: `Kontak bernama "${target}" tidak ditemukan di buku kontak.`,
        };
      }
      const cleanNumber = contact.phoneNumber.replace(/[^\d+]/g, '');
      await openExternalUrl(`tel:${cleanNumber}`);
      return {
        handled: true,
        actionLabel: 'Action: Phone',
        reply: `Siap Boss, menghubungi ${contact.name} (${contact.phoneNumber}).`,
      };
    } catch (err: any) {
      return {
        handled: true,
        actionLabel: 'Action: Contacts',
        reply: err?.message ?? 'Gagal mengakses kontak.',
      };
    }
  }

  return { handled: false, reply: '' };
}
