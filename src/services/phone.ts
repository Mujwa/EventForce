/**
 * Phone normalization, E.164 formatting, and validation helpers.
 * Handles Kenyan local numbers (07xx / 01xx -> +2547xx / +2541xx) as well as international numbers.
 */
export interface NormalizedPhone {
  valid: boolean;
  callingCode: string;
  phoneLocal: string;
  phoneE164: string;
  error?: string;
}

export function normalizePhone(rawInput: string, defaultCallingCode = '+254'): NormalizedPhone {
  const cleaned = rawInput.trim().replace(/[\s\-().]/g, '');
  if (!cleaned) {
    return { valid: false, callingCode: defaultCallingCode, phoneLocal: '', phoneE164: '', error: 'Phone number is required.' };
  }

  let callingCode = defaultCallingCode.startsWith('+') ? defaultCallingCode : `+${defaultCallingCode}`;
  let localDigits = '';

  if (cleaned.startsWith('+')) {
    const knownCodes = ['+254', '+256', '+255', '+250', '+234', '+27', '+44', '+49', '+91', '+1'];
    const matched = knownCodes.find((c) => cleaned.startsWith(c));
    if (matched) {
      callingCode = matched;
      localDigits = cleaned.slice(matched.length).replace(/^0+/, '');
    } else {
      const m = cleaned.match(/^(\+\d{1,3})(\d{6,12})$/);
      if (!m) {
        return { valid: false, callingCode, phoneLocal: cleaned, phoneE164: '', error: 'Invalid international E.164 phone format.' };
      }
      callingCode = m[1];
      localDigits = m[2];
    }
  } else if (cleaned.startsWith('00')) {
    return normalizePhone(`+${cleaned.slice(2)}`, defaultCallingCode);
  } else {
    const codeDigits = callingCode.slice(1);
    if (cleaned.startsWith(codeDigits) && cleaned.length >= codeDigits.length + 7) {
      localDigits = cleaned.slice(codeDigits.length).replace(/^0+/, '');
    } else {
      localDigits = cleaned.replace(/^0+/, '');
    }
  }

  if (!/^\d{6,12}$/.test(localDigits)) {
    return {
      valid: false,
      callingCode,
      phoneLocal: localDigits,
      phoneE164: '',
      error: 'Phone number must contain 6 to 12 local digits.',
    };
  }

  const phoneE164 = `${callingCode}${localDigits}`;
  if (!/^\+[1-9]\d{6,14}$/.test(phoneE164)) {
    return {
      valid: false,
      callingCode,
      phoneLocal: localDigits,
      phoneE164,
      error: 'Phone number does not meet E.164 format requirements.',
    };
  }

  return {
    valid: true,
    callingCode,
    phoneLocal: localDigits,
    phoneE164,
  };
}

export function maskPhone(phoneE164: string): string {
  if (phoneE164.length < 8) return phoneE164;
  return `${phoneE164.slice(0, 5)}••••${phoneE164.slice(-3)}`;
}
