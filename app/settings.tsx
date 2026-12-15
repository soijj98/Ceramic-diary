
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { colors, radius, spacing } from "@/constants/theme";

export default function SettingsScreen() {
  const router = useRouter();
  const { user } = useAuth();

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()}>
          <Text style={styles.back}>‹  Takaisin</Text>
        </Pressable>

        <Text style={styles.brand}>KLAYRIA</Text>
        <Text style={styles.title}>Asetukset</Text>
        <Text style={styles.subtitle}>
          Hallitse omaa Klayria-tiliäsi.
        </Text>

        <Text style={styles.section}>TILI</Text>
        <View style={styles.card}>
          <Text style={styles.label}>Sähköpostiosoite</Text>
          <Text style={styles.value}>{user?.email}</Text>
        </View>

        <Text style={styles.section}>SOVELLUS</Text>
        <View style={styles.card}>
          <Text style={styles.value}>Klayria</Text>
          <Text style={styles.description}>
            Keramiikkapäiväkirjasi.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.md,
  },
  back: {
    fontSize: 15,
    color: colors.accent,
    marginBottom: 35,
  },
  brand: {
    fontSize: 12,
    letterSpacing: 4,
    color: colors.accent,
    fontWeight: "700",
  },
  title: {
    fontSize: 30,
    fontWeight: "700",
    color: colors.text,
    marginTop: 12,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 6,
    marginBottom: 35,
  },
  section: {
    fontSize: 10,
    letterSpacing: 2,
    color: colors.accent,
    marginBottom: 10,
    marginTop: 15,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
  },
  label: {
    fontSize: 11,
    color: colors.textMuted,
    marginBottom: 7,
  },
  value: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.text,
  },
  description: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 5,
  },
});
