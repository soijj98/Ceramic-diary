import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as Linking from "expo-linking";
import { supabase } from "@/lib/supabase";
import { colors, radius, spacing } from "@/constants/theme";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleReset() {
    if (!email.trim()) {
      setError("Anna sähköpostiosoitteesi.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const redirectTo = Linking.createURL("reset-password");

      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo }
      );

      if (error) throw error;

      setMessage(
        "Jos sähköpostiosoitteeseen liittyy tili, lähetämme sinne salasanan palautuslinkin. Tarkista myös roskapostikansio."
      );
    } catch (err: any) {
      setError(err?.message ?? "Sähköpostin lähetys epäonnistui.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <SafeAreaView
        style={[
          styles.inner,
          { paddingBottom: spacing.md + insets.bottom },
        ]}
        edges={["top", "left", "right", "bottom"]}
      >
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>← Takaisin</Text>
        </Pressable>

        <Text style={styles.title}>Unohtuiko salasana?</Text>

        <Text style={styles.description}>
          Anna tilisi sähköpostiosoite. Lähetämme sinulle linkin, jonka kautta
          voit asettaa uuden salasanan.
        </Text>

        <Text style={styles.label}>Sähköposti</Text>

        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          placeholder="sina@esimerkki.fi"
          placeholderTextColor={colors.textMuted}
        />

        {!!error && <Text style={styles.error}>{error}</Text>}
        {!!message && <Text style={styles.success}>{message}</Text>}

        <Pressable
          style={styles.button}
          onPress={handleReset}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {loading ? "Lähetetään…" : "Lähetä palautuslinkki"}
          </Text>
        </Pressable>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  inner: {
    flex: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  back: {
    color: colors.accent,
    fontWeight: "600",
    fontSize: 15,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    color: colors.text,
    marginTop: spacing.xl,
  },
  description: {
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 23,
    marginTop: spacing.md,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textMuted,
    marginTop: spacing.xl,
    marginBottom: spacing.xs,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: spacing.sm,
    fontSize: 16,
    color: colors.text,
  },
  button: {
    backgroundColor: colors.accentDark,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: "center",
    marginTop: spacing.lg,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#000000",
  },
  error: {
    color: colors.danger,
    marginTop: spacing.md,
  },
  success: {
    color: colors.accent,
    marginTop: spacing.md,
    lineHeight: 21,
  },
});