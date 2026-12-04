/**
 * Sign-in by SMS code lives on the sign-in screen (Phone tab). Old links to this
 * screen open it.
 */
import React from 'react';
import { Redirect } from 'expo-router';

export default function OtpMoved() {
  return <Redirect href="/(auth)/login" />;
}
