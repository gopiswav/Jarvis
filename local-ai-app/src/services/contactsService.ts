import * as Contacts from 'expo-contacts';

export interface MatchedContact {
  name: string;
  phoneNumber: string;
}

export async function findContactPhoneByName(
  queryName: string
): Promise<MatchedContact | null> {
  const cleaned = queryName.trim().toLowerCase();
  if (!cleaned) return null;

  const { status } = await Contacts.requestPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Izin akses Kontak (Contacts) diperlukan untuk menelepon lewat nama.');
  }

  const { data } = await Contacts.getContactsAsync({
    fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name],
    name: queryName.trim(),
  });

  const candidates = data.length > 0
    ? data
    : (
        await Contacts.getContactsAsync({
          fields: [Contacts.Fields.PhoneNumbers, Contacts.Fields.Name],
        })
      ).data;

  // Prefer exact match first, then partial match
  const exact = candidates.find(
    (c) => (c.name ?? '').trim().toLowerCase() === cleaned && (c.phoneNumbers?.length ?? 0) > 0
  );
  const partial = candidates.find(
    (c) => (c.name ?? '').toLowerCase().includes(cleaned) && (c.phoneNumbers?.length ?? 0) > 0
  );

  const match = exact ?? partial;
  const phone = match?.phoneNumbers?.[0]?.number;
  if (!match || !phone) {
    return null;
  }

  return {
    name: match.name || queryName.trim(),
    phoneNumber: phone,
  };
}

