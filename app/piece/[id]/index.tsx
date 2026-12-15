import { useCallback, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from "expo-router";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
  Piece,
  PieceStatus,
  PIECE_STATUS_LABELS,
  StepWithPhotos,
} from "@/types";
import {
  deleteStep,
  getPiece,
  listStepsWithPhotos,
  updatePieceStatus,
} from "@/lib/data";
import { StepCard } from "@/components/StepCard";
import { colors, radius, spacing } from "@/constants/theme";

const STATUS_ORDER: PieceStatus[] = [
  "luonnos",
  "aktiivinen",
  "valmis",
];

export default function PieceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [piece, setPiece] = useState<Piece | null>(null);
  const [steps, setSteps] = useState<StepWithPhotos[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [confirmStepId, setConfirmStepId] = useState<string | null>(
    null
  );

  const load = useCallback(async () => {
    if (!id) return;

    try {
      setErrorMsg(null);

      const [pieceData, stepsData] = await Promise.all([
        getPiece(id),
        listStepsWithPhotos(id),
      ]);

      setPiece(pieceData);
      setSteps(stepsData);
    } catch (err) {
      setErrorMsg("Tietojen lataus epäonnistui.");
      console.error(err);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function cycleStatus() {
    if (!piece) return;

    const nextIndex =
      (STATUS_ORDER.indexOf(piece.status) + 1) %
      STATUS_ORDER.length;

    const next = STATUS_ORDER[nextIndex];

    try {
      await updatePieceStatus(piece.id, next);
      setPiece({ ...piece, status: next });
    } catch (err) {
      console.error(err);
    }
  }

  async function handleDeleteStep(stepId: string) {
    try {
      await deleteStep(stepId);
      setSteps((prev) => prev.filter((s) => s.id !== stepId));
      setConfirmStepId(null);
    } catch (err) {
      setErrorMsg("Vaiheen poisto epäonnistui.");
      console.error(err);
    }
  }

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={["top", "left", "right"]}
    >
      <View style={styles.container}>
        {piece && (
          <>
            <View style={styles.headerRow}>
              <Text style={styles.title}>{piece.title}</Text>

              <Pressable
                style={styles.editPieceButton}
                onPress={() =>
                  router.push(`/piece/${piece.id}/edit`)
                }
              >
                <Text style={styles.editPieceText}>Muokkaa</Text>
              </Pressable>

              <Pressable
                style={styles.statusPill}
                onPress={cycleStatus}
              >
                <Text style={styles.statusPillText}>
                  {PIECE_STATUS_LABELS[piece.status]}
                </Text>
              </Pressable>
            </View>

            {piece.description ? (
              <Text style={styles.description}>
                {piece.description}
              </Text>
            ) : null}

            <Text style={styles.subtitle}>
              {piece.clay_type ?? "Savityyppi ei tiedossa"}
              {piece.start_weight_g != null
                ? ` · alku ${piece.start_weight_g} g`
                : ""}
            </Text>
          </>
        )}

        {errorMsg && (
          <Text style={styles.error}>{errorMsg}</Text>
        )}

        <FlatList
          data={steps}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: 104 + insets.bottom },
          ]}
          renderItem={({ item }) => (
            <StepCard
              step={item}
              onEdit={() =>
                router.push(`/piece/${id}/edit-step/${item.id}`)
              }
              onDelete={() => setConfirmStepId(item.id)}
            />
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>
              Ei vielä vaiheita. Lisää ensimmäinen alta.
            </Text>
          }
        />

        <Pressable
          style={[
            styles.fab,
            { bottom: spacing.lg + insets.bottom },
          ]}
          onPress={() => router.push(`/piece/${id}/add-step`)}
        >
          <Text style={styles.fabText}>+ Lisää vaihe</Text>
        </Pressable>

        {confirmStepId && (
          <View style={styles.confirmOverlay}>
            <View style={styles.confirmBox}>
              <Text style={styles.confirmTitle}>
                Poistetaanko vaihe?
              </Text>

              <Text style={styles.confirmText}>
                Vaihe ja sen kuvat poistetaan pysyvästi.
              </Text>

              <View style={styles.confirmActions}>
                <Pressable
                  style={styles.cancelButton}
                  onPress={() => setConfirmStepId(null)}
                >
                  <Text style={styles.cancelText}>Peruuta</Text>
                </Pressable>

                <Pressable
                  style={styles.deleteButton}
                  onPress={() =>
                    handleDeleteStep(confirmStepId)
                  }
                >
                  <Text style={styles.deleteButtonText}>
                    Poista
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  title: {
    flex: 1,
    fontSize: 24,
    fontWeight: "800",
    color: colors.text,
    marginRight: spacing.sm,
  },
  editPieceButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent,
    marginRight: spacing.sm,
  },
  editPieceText: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: "700",
  },
  statusPill: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.accentDark,
  },
  description: {
    fontSize: 14,
    color: colors.text,
    marginTop: spacing.sm,
    lineHeight: 20,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  list: {
    paddingBottom: 104,
  },
  empty: {
    marginTop: spacing.xl,
    textAlign: "center",
    color: colors.textMuted,
  },
  error: {
    color: colors.danger,
    marginBottom: spacing.sm,
  },
  fab: {
    position: "absolute",
    bottom: spacing.lg,
    right: spacing.lg,
    left: spacing.lg,
    backgroundColor: colors.accent,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    alignItems: "center",
  },
  fabText: {
    color: "#FFF8EE",
    fontWeight: "700",
    fontSize: 16,
  },
  confirmOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    padding: spacing.lg,
    zIndex: 20,
  },
  confirmBox: {
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.lg,
  },
  confirmTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: colors.text,
  },
  confirmText: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  confirmActions: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  cancelButton: {
    flex: 1,
    alignItems: "center",
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  cancelText: {
    color: colors.text,
    fontWeight: "600",
  },
  deleteButton: {
    flex: 1,
    alignItems: "center",
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.danger,
  },
  deleteButtonText: {
    color: "white",
    fontWeight: "700",
  },
});