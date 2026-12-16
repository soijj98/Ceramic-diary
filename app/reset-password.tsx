import { useEffect, useState } from "react";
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

export default function ResetPasswordScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function handleUrl(url: string) {
      try {
        const hash = url.split("#")[1] ?? "";
        const query = url.split("?")[1]?.split("#")[0] ?? "";

        const params = new URLSearchParams(`${query}&${hash}`);

        const accessToken = params.get("access_token");
        const refreshToken = params.get("refresh_token");
        const errorDescription = params.get("error_description");

        if (errorDescription) {
          throw new Error(decodeURIComponent(errorDescription));
        }

        if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (error) throw error;

          if (mounted) setReady(true);
          return;
        }

        const { data } = await supabase.auth.getSession();

        if (data.session && mounted) {
          setReady(true);
        } else {
          throw new Error(
            "Palautuslinkki ei ole voimassa. Pyydä uusi palautuslinkki."
          );
        }
      } catch (err: any) {
        if (mounted) {
          setError(
            err?.message ?? "Salasanan palautuslinkin käsittely epäonnistui."
          );
        }
      }
    }

    Linking.getInitialURL().then((url) => {
      if (url) {
        handleUrl(url);
      } else {
        handleUrl("");
      }
    });

    const subscription = Linking.addEventListener("url", ({ url }) => {
      handleUrl(url);
    });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  async function handleUpdatePassword() {
    if (password.length < 6) {
      setError("Salasanan täytyy olla vähintään 6 merkkiä pitkä.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Salasanat eivät täsmää.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) throw error;

      setSuccess(true);
    } catch (err: any) {
      setError(err?.message ?? "Salasanan vaihtaminen epäonnistui.");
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
        <Text style={styles.title}>
          {success ? "Salasana vaihdettu!" : "Aseta uusi salasana"}
        </Text>

        {success ? (
          <>
            <Text style={styles.description}>
              Uusi salasanasi on tallennettu onnistuneesti. Voit nyt kirjautua
              sisään uudella salasanallasi.
            </Text>

            <Pressable
              style={styles.button}
              onPress={() => router.replace("/login")}
            >
              <Text style={styles.buttonText}>Kirjaudu sisään</Text>
            </Pressable>
          </>
        ) : !ready ? (
          <Text style={styles.description}>
            {error || "Vahvistetaan palautuslinkkiä…"}
          </Text>
        ) : (
          <>
            <Text style={styles.description}>
              Valitse tilillesi uusi salasana.
            </Text>

            <Text style={styles.label}>Uusi salasana</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              placeholder="Uusi salasana"
              placeholderTextColor={colors.textMuted}
            />

            <Text style={styles.label}>Vahvista uusi salasana</Text>
            <TextInput
              style={styles.input}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              placeholder="Kirjoita salasana uudelleen"
              placeholderTextColor={colors.textMuted}
            />

            <Pressable
              onPress={() => setShowPassword(!showPassword)}
              style={styles.visibility}
            >
              <Text style={styles.visibilityText}>
                {showPassword ? "Piilota salasanat" : "Näytä salasanat"}
              </Text>
            </Pressable>

            {!!error && <Text style={styles.error}>{error}</Text>}

            <Pressable
              style={styles.button}
              onPress={handleUpdatePassword}
              disabled={loading}
            >
              <Text style={styles.buttonText}>
                {loading ? "Tallennetaan…" : "Vaihda salasana"}
              </Text>
            </Pressable>
          </>
        )}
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
    marginTop: spacing.lg,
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
  visibility: {
    alignSelf: "flex-end",
    marginTop: spacing.sm,
  },
  visibilityText: {
    color: colors.accent,
    fontWeight: "600",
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
});