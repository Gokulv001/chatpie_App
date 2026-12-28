import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import SignInScreen from '../module/auth/signin/screen/SignInScreen';
import SignUpScreen from '../module/auth/signup/screen/SignUpScreen';
import ForgotPasswordScreen from '../module/auth/forgotPassword/screen/ForgotPasswordScreen';

const Stack = createNativeStackNavigator();

export default function AuthNavigator({ onSignIn, onSignUp }) {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="SignIn">
        {(props) => <SignInScreen {...props} onSignIn={onSignIn} />}
      </Stack.Screen>
      <Stack.Screen name="SignUp">
        {(props) => <SignUpScreen {...props} onSignUp={onSignUp} />}
      </Stack.Screen>
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
    </Stack.Navigator>
  );
}
