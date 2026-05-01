// mobile/App.js
import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { AuthProvider, useAuth } from './context/AuthContext';

import LoginScreen          from './screens/LoginScreen';
import SignupScreen         from './screens/SignupScreen';
import ForgotPasswordScreen from './screens/ForgotPasswordScreen';
import ResetPasswordScreen  from './screens/ResetPasswordScreen';

import HomeScreen      from './screens/HomeScreen';
import ScanScreen      from './screens/ScanScreen';
import ResultsScreen   from './screens/ResultsScreen';
import RecommendScreen from './screens/RecommendScreen';
import ProfileScreen   from './screens/ProfileScreen';
import MLDiseaseSelectScreen from './screens/MLDiseaseSelectScreen';
import MLPredictScreen       from './screens/MLPredictScreen';

const Stack = createNativeStackNavigator();

const SO = { headerShown: false, contentStyle: { backgroundColor: '#0D0D14' } };

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={SO}>
      <Stack.Screen name="Login"          component={LoginScreen}          />
      <Stack.Screen name="Signup"         component={SignupScreen}         />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="ResetPassword"  component={ResetPasswordScreen}  />
    </Stack.Navigator>
  );
}

function MainStack() {
  return (
    <Stack.Navigator screenOptions={SO}>
      <Stack.Screen name="Home"            component={HomeScreen}            />
      <Stack.Screen name="Scan"            component={ScanScreen}            />
      <Stack.Screen name="Results"         component={ResultsScreen}         />
      <Stack.Screen name="Recommend"       component={RecommendScreen}       />
      <Stack.Screen name="Profile"         component={ProfileScreen}         />
      <Stack.Screen name="MLDiseaseSelect" component={MLDiseaseSelectScreen} />
      <Stack.Screen name="MLPredict"       component={MLPredictScreen}       />
    </Stack.Navigator>
  );
}

function RootNavigator() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: '#0D0D14', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#C62828" size="large" />
      </View>
    );
  }
  return user ? <MainStack /> : <AuthStack />;
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer>
        <StatusBar style="light" />
        <RootNavigator />
      </NavigationContainer>
    </AuthProvider>
  );
}
