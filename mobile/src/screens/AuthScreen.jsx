import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function AuthScreen() {
  const insets = useSafeAreaInsets();
  const { palette } = useTheme();
  const { login, register } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim() || !password.trim() || (!isLogin && !name.trim())) {
      Alert.alert('Required Fields', 'Please complete all required fields.');
      return;
    }

    try {
      setSubmitting(true);
      if (isLogin) {
        await login(email.trim(), password);
      } else {
        await register(name.trim(), email.trim(), password);
      }
    } catch (err) {
      Alert.alert('Authentication Failed', err.message || 'Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[
        styles.container,
        {
          backgroundColor: palette.bg,
          paddingTop: insets.top,
          paddingBottom: Math.max(insets.bottom, 16),
        },
      ]}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.brandBox}>
          <View
            style={[
              styles.logoCircle,
              { backgroundColor: palette.card, borderColor: palette.border },
            ]}
          >
            <Image
              source={require('../../assets/icon.png')}
              style={styles.logoImg}
              resizeMode="contain"
            />
          </View>
          <Text style={[styles.brandTitle, { color: palette.text }]}>Seyal</Text>
          <Text style={[styles.brandTagline, { color: palette.textMuted }]}>
            Your Personal &amp; Team Productivity OS
          </Text>
        </View>

        <View
          style={[styles.card, { backgroundColor: palette.card, borderColor: palette.border }]}
        >
          <View
            style={[
              styles.tabContainer,
              { backgroundColor: palette.surfaceAlt, borderColor: palette.border },
            ]}
          >
            <TouchableOpacity
              style={[styles.tab, isLogin && { backgroundColor: palette.primary }]}
              onPress={() => setIsLogin(true)}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: isLogin ? '#ffffff' : palette.textMuted },
                ]}
              >
                Log In
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, !isLogin && { backgroundColor: palette.primary }]}
              onPress={() => setIsLogin(false)}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: !isLogin ? '#ffffff' : palette.textMuted },
                ]}
              >
                Sign Up
              </Text>
            </TouchableOpacity>
          </View>

          {!isLogin && (
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: palette.textMuted }]}>Full Name</Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: palette.inputBg,
                    borderColor: palette.border,
                    color: palette.text,
                  },
                ]}
                placeholder="Aravindh Prabu"
                placeholderTextColor={palette.textSubtle}
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
              />
            </View>
          )}

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: palette.textMuted }]}>Email Address</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: palette.inputBg,
                  borderColor: palette.border,
                  color: palette.text,
                },
              ]}
              placeholder="you@example.com"
              placeholderTextColor={palette.textSubtle}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: palette.textMuted }]}>Password</Text>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: palette.inputBg,
                  borderColor: palette.border,
                  color: palette.text,
                },
              ]}
              placeholder="••••••••"
              placeholderTextColor={palette.textSubtle}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          <TouchableOpacity
            style={[
              styles.button,
              { backgroundColor: palette.primary },
              submitting && { opacity: 0.7 },
            ]}
            onPress={handleSubmit}
            disabled={submitting}
            activeOpacity={0.85}
          >
            {submitting ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.buttonText}>{isLogin ? 'Sign In' : 'Create Workspace'}</Text>
            )}
          </TouchableOpacity>

          <View style={styles.secureBadge}>
            <Text style={[styles.secureText, { color: palette.textSubtle }]}>
              🔒 End-to-end cloud sync with AWS &amp; MongoDB Atlas
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  brandBox: { alignItems: 'center', marginBottom: 28 },
  logoCircle: {
    width: 76,
    height: 76,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    borderWidth: 1,
  },
  logoImg: { width: 58, height: 58 },
  brandTitle: { fontSize: 32, fontWeight: '900', letterSpacing: -0.5 },
  brandTagline: { fontSize: 13, marginTop: 4 },
  card: { borderRadius: 24, padding: 22, borderWidth: 1 },
  tabContainer: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
    borderWidth: 1,
  },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  tabText: { fontSize: 13, fontWeight: '800' },
  inputGroup: { marginBottom: 16 },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    fontWeight: '600',
  },
  button: {
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  secureBadge: { marginTop: 18, alignItems: 'center' },
  secureText: { fontSize: 11, fontWeight: '600' },
});
