/**
 * Two steps in one block: the mobile number, then the 6-digit SMS code. `mode="signin"` signs in with the number
 * (app/(auth)/login.tsx); `mode="link"` attaches the number to the signed-in store account (Sign-in and security).
 */
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Banner, Button, LinkButton, TextField, SellerColors as C, S } from './kit';
import {
  OTP_LENGTH, PhoneAuthError, RESEND_SECONDS, indianE164, linkPhoneWithCode, maskedPhone, otpCodeOf, sendPhoneCode, signInWithPhoneCode,
} from './phoneAuth';

export function PhoneCodeFlow({ mode, onDone, submitLabel }: { mode: 'signin' | 'link'; onDone: () => void; submitLabel: string }) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [e164, setE164] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(w => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async (number: string) => {
    setBusy(true);
    setError('');
    try {
      await sendPhoneCode(number);
      setE164(number);
      setWait(RESEND_SECONDS);
    } catch (e) {
      setError(e instanceof PhoneAuthError ? e.message : 'We could not send the code. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const submitPhone = () => {
    const n = indianE164(phone);
    if (!n) return setFieldError('Enter a valid 10-digit Indian mobile number starting with 6, 7, 8 or 9.');
    setFieldError('');
    if (!busy) void send(n);
  };

  const submitCode = async () => {
    const c = otpCodeOf(code);
    if (!c || !e164) return setFieldError(`Enter the ${OTP_LENGTH}-digit code from the SMS.`);
    if (busy) return;
    setFieldError('');
    setBusy(true);
    setError('');
    try {
      if (mode === 'signin') await signInWithPhoneCode(e164, c);
      else await linkPhoneWithCode(e164, c);
      onDone();
    } catch (e) {
      setError(e instanceof PhoneAuthError ? e.message : 'We could not check the code. Try again.');
      if (e instanceof PhoneAuthError && e.restart) {
        setE164(null);
        setCode('');
      }
      setBusy(false);
    }
  };

  return (
    <View>
      {error ? <Banner tone="error" message={error} /> : null}
      {!e164 ? (
        <>
          <TextField
            label="Mobile number"
            prefix="+91"
            placeholder="98765 43210"
            value={phone}
            onChangeText={v => {
              setPhone(v.replace(/[^\d+ ]/g, '').slice(0, 16));
              setError('');
            }}
            error={fieldError}
            helper="We send a 6-digit code by SMS."
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            returnKeyType="go"
            onSubmitEditing={submitPhone}
            maxLength={16}
            testID="phone-number"
            last
          />
          <View style={st.gap} />
          <Button label="Send code" onPress={submitPhone} loading={busy} testID="phone-send" />
        </>
      ) : (
        <>
          <TextField
            label={`Code sent to ${maskedPhone(e164)}`}
            placeholder="123456"
            value={code}
            onChangeText={v => {
              setCode(v.replace(/[^\d ]/g, '').slice(0, 7));
              setError('');
            }}
            error={fieldError}
            keyboardType="number-pad"
            autoComplete="sms-otp"
            textContentType="oneTimeCode"
            returnKeyType="go"
            onSubmitEditing={submitCode}
            maxLength={7}
            testID="phone-code"
            last
          />
          <View style={st.gap} />
          <Button label={submitLabel} onPress={submitCode} loading={busy} testID="phone-confirm" />
          <View style={st.row}>
            <LinkButton label={wait > 0 ? `Resend in ${wait}s` : 'Resend code'} onPress={() => (wait > 0 || busy ? undefined : void send(e164))} testID="phone-resend" />
            <LinkButton
              label="Change number"
              onPress={() => {
                setE164(null);
                setCode('');
                setError('');
                setFieldError('');
              }}
              testID="phone-change"
            />
          </View>
          <Text style={st.note}>The code is valid for a few minutes. Never share it with anyone.</Text>
        </>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  gap: { height: S.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: S.md },
  note: { fontSize: 13, lineHeight: 19, color: C.textMuted, marginTop: S.sm },
});
