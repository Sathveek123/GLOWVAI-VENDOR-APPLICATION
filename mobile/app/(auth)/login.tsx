/**
 * Store sign-in (project glowvai-38bde): mobile number + SMS code first, or email + password for accounts that have one.
 * Both open the same store: the Firebase uid is the vendor id here and on the vendor website.
 * After sign-in the splash router (app/index.tsx) decides the next screen.
 */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Platform, type TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  AuthFrame,
  AuthLinkRow,
  Banner,
  Button,
  LinkButton,
  PasswordField,
  Segmented,
  TextField,
  useDocumentTitle,
  useLayout,
  SellerColors as C,
  S,
} from '../../src/features/onboarding/kit';
import { PhoneCodeFlow } from '../../src/features/onboarding/PhoneCodeFlow';
import { authErrorMessage, signIn } from '../../src/features/onboarding/auth';
import { validateEmail } from '../../src/features/onboarding/validation';
import { authReady } from '../../src/services/session';
import { clearVendorMe } from '../../src/services/vendorApi/account';

export default function LoginScreen() {
  const router = useRouter();
  const { isPhone } = useLayout();
  useDocumentTitle('Sign in');

  const [method, setMethod] = useState<'Phone' | 'Email'>('Phone');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const passwordRef = useRef<TextInput>(null);

  // Already signed in (for example after Back): let the router decide.
  useEffect(() => {
    let active = true;
    authReady().then(user => {
      if (active && user) router.replace('/');
    });
    return () => {
      active = false;
    };
  }, []);

  const errors = {
    email: validateEmail(email),
    password: password ? '' : 'Enter your password',
  };

  const submit = async () => {
    setShowAll(true);
    if (errors.email || errors.password || busy) return;
    setBusy(true);
    setError('');
    try {
      await signIn(email, password);
      clearVendorMe();
      router.replace('/');
    } catch (e) {
      setError(authErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <AuthFrame
      title="Sign in to your store"
      lead={method === 'Phone' ? 'Use the mobile number on your GlowVai store. It is the same sign-in as on the website.' : 'Use the email and password of your GlowVai Seller account.'}
      testID="login"
      below={
        <AuthLinkRow text="New to GlowVai? Sign in with your phone, or" link="create an account with email" onPress={() => router.push('/(auth)/register')} testID="login-register" />
      }
    >
      <Segmented label="Sign in with" options={['Phone', 'Email'] as const} value={method} onChange={m => { setMethod(m); setError(''); }} />
      <View style={{ height: S.lg }} />

      {method === 'Phone' ? (
        <PhoneCodeFlow
          mode="signin"
          submitLabel="Sign in"
          onDone={() => {
            clearVendorMe();
            router.replace('/');
          }}
        />
      ) : (
      <>
      {error ? <Banner tone="error" message={error} /> : null}

      <TextField
        label="Email"
        placeholder="name@example.com"
        value={email}
        onChangeText={v => {
          setEmail(v.replace(/\s/g, ''));
          setError('');
        }}
        error={showAll ? errors.email : ''}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        autoFocus={Platform.OS === 'web' && !isPhone}
        maxLength={120}
        testID="login-email"
      />
      <PasswordField
        ref={passwordRef}
        label="Password"
        placeholder="Your password"
        value={password}
        onChangeText={v => {
          setPassword(v);
          setError('');
        }}
        error={showAll ? errors.password : ''}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
        maxLength={128}
        last
        testID="login-password"
      />
      <View style={st.forgot}>
        <LinkButton label="Forgot password?" onPress={() => router.push({ pathname: '/(auth)/forgot-password', params: email ? { email } : {} })} testID="login-forgot" />
      </View>

      <Button label="Sign in" onPress={submit} loading={busy} testID="login-submit" />
      </>
      )}
    </AuthFrame>
  );
}

const st = StyleSheet.create({
  forgot: { alignItems: 'flex-end', marginTop: S.xs, marginBottom: S.md, marginRight: -S.sm },
  note: { flexDirection: 'row', alignItems: 'flex-start', marginTop: S.xl, paddingTop: S.lg, borderTopWidth: 1, borderTopColor: C.border },
  noteIcon: { marginRight: S.sm, marginTop: 1 },
  noteText: { flex: 1, fontSize: 14, lineHeight: 20, color: C.textSecondary },
});
