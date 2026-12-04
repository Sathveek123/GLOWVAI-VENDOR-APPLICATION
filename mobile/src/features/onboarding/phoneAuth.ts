/**
 * Phone number + SMS code sign-in, and linking a phone or an email to the signed-in store account.
 *
 * One person = one Firebase uid = one vendor id, on this app and on the GlowVai vendor website. The SMS is sent and
 * checked by the GlowVai server (POST /api/auth/otp/request and /verify on the shop host, which has per-IP, per-phone
 * and daily limits). A correct code returns a Firebase custom token for the phone's account, and the app signs in with
 * it (signInWithCustomToken, JS SDK: no native module). Nothing here logs or stores the number or the code.
 */
import { EmailAuthProvider, linkWithCredential, sendEmailVerification, signInWithCustomToken } from 'firebase/auth';
import { CLIENT_HEADERS, ENV } from '../../config/env';
import { getFirebaseAuth } from '../../config/firebase';
import { vendorFetch } from '../../services/vendorApi/http';

export const RESEND_SECONDS = 30;
export const OTP_LENGTH = 6;

/** "+919876543210" from a number as typed (10 digits starting 6-9, optional +91, 91 or 0 in front), or null. */
export function indianE164(input: string): string | null {
  const digits = input.replace(/[\s()-]/g, '').replace(/^\+/, '');
  const national = digits.replace(/^(91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(national) ? `+91${national}` : null;
}

/** "+91 ••••• 3210": the screen shows the last four digits only. */
export const maskedPhone = (e164: string): string => `+91 ••••• ${e164.slice(-4)}`;

export const otpCodeOf = (input: string): string | null => {
  const d = input.replace(/\s/g, '');
  return /^\d{6}$/.test(d) ? d : null;
};

export class PhoneAuthError extends Error {
  /** True when the code can no longer be checked and a new one must be requested. */
  restart: boolean;
  constructor(message: string, restart = false) {
    super(message);
    this.restart = restart;
  }
}

const SERVER_COPY: Record<string, { text: string; restart?: boolean }> = {
  INVALID_PHONE: { text: "That phone number doesn't look right. Check it and try again." },
  INVALID_CODE: { text: 'Enter the 6-digit code from the SMS.' },
  CODE_WRONG: { text: 'That code is wrong. Check the SMS and try again.' },
  CODE_EXPIRED: { text: 'This code has expired. Request a new one.', restart: true },
  TOO_MANY_ATTEMPTS: { text: 'Too many wrong codes. Request a new code.', restart: true },
  TOO_MANY_REQUESTS: { text: 'Too many attempts. Wait a while, then try again.' },
  COOLDOWN: { text: 'Please wait a little before asking for another code.' },
  DAILY_LIMIT: { text: 'We cannot send codes right now. Try again later.' },
  OTP_NOT_CONFIGURED: { text: 'Phone sign-in is not switched on yet. Use your email instead, or try again later.' },
  SIGN_IN_FAILED: { text: 'We could not sign you in. Please try again.' },
};
const GENERIC = 'Something went wrong. Please try again.';
const OFFLINE = "Can't reach GlowVai. Check your internet and try again.";

async function otpCall(path: 'request' | 'verify', body: Record<string, string>): Promise<Record<string, unknown>> {
  let res: Response;
  try {
    res = await fetch(`${ENV.apiUrl}/api/auth/otp/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...CLIENT_HEADERS },
      body: JSON.stringify(body),
    });
  } catch {
    throw new PhoneAuthError(OFFLINE);
  }
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = {};
  }
  if (res.ok && data.ok === true) return data;
  const copy = SERVER_COPY[typeof data.error === 'string' ? data.error : ''];
  throw new PhoneAuthError(copy?.text ?? GENERIC, !!copy?.restart);
}

/** Sends the 6-digit code by SMS. */
export async function sendPhoneCode(e164: string): Promise<void> {
  await otpCall('request', { phone: e164 });
}

/** Checks the code and signs the phone's account in. Returns the Firebase uid. */
export async function signInWithPhoneCode(e164: string, code: string): Promise<string> {
  const data = await otpCall('verify', { phone: e164, code });
  try {
    const cred = await signInWithCustomToken(getFirebaseAuth(), String(data.customToken));
    return cred.user.uid;
  } catch {
    throw new PhoneAuthError(SERVER_COPY.SIGN_IN_FAILED.text);
  }
}

/**
 * Attaches a phone number to the signed-in account (the code came from sendPhoneCode). The same store then opens with
 * that number on the website too. Refused when another GlowVai account already uses the number.
 */
export async function linkPhoneWithCode(e164: string, code: string): Promise<void> {
  try {
    await vendorFetch('/api/vendor/link-phone', { method: 'POST', body: { phone: e164, code } });
  } catch (e) {
    const err = e as { message?: string; code?: string };
    throw new PhoneAuthError(err.message || GENERIC, err.code === 'CODE_EXPIRED');
  }
  await getFirebaseAuth().currentUser?.getIdToken(true);
}

/** Attaches an email + password to the signed-in (phone) account, and sends the verification link. */
export async function linkEmailPassword(email: string, password: string): Promise<void> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw Object.assign(new Error('signed out'), { code: 'auth/user-token-expired' });
  const cred = await linkWithCredential(user, EmailAuthProvider.credential(email.trim().toLowerCase(), password));
  try {
    await sendEmailVerification(cred.user);
  } catch {
    // The account is linked; "Resend" is on the verify screen.
  }
  await cred.user.getIdToken(true);
}
