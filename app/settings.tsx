import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { colors, radius, spacing } from "@/constants/theme";

export default function SettingsScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  return (
    <SafeAreaView style={styles.container} edges={["left", "right"]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: spacing.xl + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <Text style={styles.brand}>KLAYRIA</Text>
          <View style={styles.wipBadge}>
            <Text style={styles.wipBadgeText}>Tekeillä</Text>
          </View>
        </View>

        <Text style={styles.subtitle}>
          Hallitse omaa Klayria-tiliäsi. Lisää asetusvalintoja lisätään
          tulevissa päivityksissä.
        </Text>

        <View style={styles.noticeCard}>
          <Text style={styles.noticeTitle}>Näkymä on vielä keskeneräinen</Text>
          <Text style={styles.noticeText}>
            Tämä sivu on vasta perusrungossaan. Tänne on tulossa myöhemmin
            muun muassa tili- ja ilmoitusasetuksia sekä sovelluksen
            lisävalintoja.
          </Text>
        </View>

        <Text style={styles.section}>TILI</Text>
        <View style={styles.card}>
          <Text style={styles.label}>Sähköpostiosoite</Text>
          <Text style={styles.value}>{user?.email ?? "Ei sähköpostia"}</Text>
        </View>

        <Text style={styles.section}>SOVELLUS</Text>
        <View style={styles.card}>
          <View style={styles.appRow}>
            <View style={styles.appInfo}>
              <Text style={styles.value}>Klayria</Text>
              <Text style={styles.description}>
                Keramiikkapäiväkirjasi töiden, vaiheiden ja ideoiden seurantaan.
              </Text>
            </View>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>Kehityksessä</Text>
            </View>
          </View>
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
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: spacing.xs,
  },
  brand: {
    fontSize: 12,
    letterSpacing: 4,
    color: colors.accent,
    fontWeight: "700",
  },
  wipBadge: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  wipBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.accentDark,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    lineHeight: 20,
  },
  noticeCard: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  noticeTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 4,
  },
  noticeText: {
    fontSize: 13,
    color: colors.textMuted,
    lineHeight: 19,
  },
  section: {
    fontSize: 11,
    letterSpacing: 1.8,
    color: colors.textMuted,
    fontWeight: "700",
    marginBottom: spacing.xs,
    marginTop: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  label: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 6,
  },
  value: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
  },
  description: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 4,
    lineHeight: 18,
  },
  appRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  appInfo: {
    flex: 1,
  },
  statusPill: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.textMuted,
  },
});