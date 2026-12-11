export interface MatchedContact {
  name: string;
  phoneNumber: string;
}

const SAMPLE_WEB_CONTACTS: MatchedContact[] = [
  { name: 'Budi', phoneNumber: '081234567890' },
  { name: 'Mama', phoneNumber: '081298765432' },
  { name: 'Andi', phoneNumber: '085611223344' },
];

export async function findContactPhoneByName(
  queryName: string
): Promise<MatchedContact | null> {
  const cleaned = queryName.trim().toLowerCase();
  if (!cleaned) return null;

  const match = SAMPLE_WEB_CONTACTS.find((c) =>
    c.name.toLowerCase().includes(cleaned)
  );
  return match ?? null;
}

