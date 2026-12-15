import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import {
  listPieces,
  getPieceCount,
  getProfileGalleryPhotos,
  getProfilePhotoFullUrl,
  ProfileGalleryPhoto,
} from "@/lib/data";

import { colors, radius, spacing } from "@/constants/theme";

import {
  ALL_STEP_TYPES,
  STEP_TYPE_LABELS,
  StepType,
} from "@/types";

type GalleryFilter = StepType | "kaikki";

export default function ProfileScreen() {
  const { user, signOut } = useAuth();

  const [pieceCount, setPieceCount] = useState<number | null>(null);
  const [allPhotos, setAllPhotos] = useState<ProfileGalleryPhoto[]>([]);
  const [filter, setFilter] = useState<GalleryFilter>("kaikki");
  const [loading, setLoading] = useState(true);
  
  const router = useRouter();

  const PAGE_SIZE = 12;

  const [page, setPage] = useState(0);
  const [totalPhotos, setTotalPhotos] = useState(0);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(null);
  const [fullImageUrl, setFullImageUrl] = useState<string | null>(null);
  const [fullImageLoading, setFullImageLoading] = useState(false);

  const visiblePhotos = allPhotos.slice(
    page * PAGE_SIZE,
    (page + 1) * PAGE_SIZE
  );

 useFocusEffect(
  useCallback(() => {
    let active = true;

    async function loadProfile() {
      setLoading(true);

      try {
        const [count, firstGallery] = await Promise.all([
          getPieceCount(),
          getProfileGalleryPhotos(
            0,
            PAGE_SIZE,
            filter === "kaikki" ? undefined : filter
          ),
        ]);

        // Haetaan myös kaikki seuraavat kuvien sivut.
        const pageCount = Math.ceil(firstGallery.total / PAGE_SIZE);

        const remainingPages = await Promise.all(
          Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) =>
            getProfileGalleryPhotos(
              index + 1,
              PAGE_SIZE,
              filter === "kaikki" ? undefined : filter
            )
          )
        );

        const loadedPhotos = [
          ...firstGallery.photos,
          ...remainingPages.flatMap((gallery) => gallery.photos),
        ];

        if (!active) return;

        setPieceCount(count);
        setAllPhotos(loadedPhotos);
        setTotalPhotos(firstGallery.total);
      } catch (error) {
        console.error("Profiilin lataaminen epäonnistui:", error);

        if (active) {
          setAllPhotos([]);
          setTotalPhotos(0);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, [filter])
);



  const email = user?.email ?? "Käyttäjä";

  const openPhoto = async (index: number) => {
  const photo = allPhotos[index];
  if (!photo) return;

  setSelectedPhotoIndex(index);
  setFullImageUrl(null);
  setFullImageLoading(true);

  try {
    const url = await getProfilePhotoFullUrl(photo.storage_path);
    setFullImageUrl(url);
  } catch (error) {
    console.error("Suuren kuvan lataus epäonnistui:", error);
  } finally {
    setFullImageLoading(false);
  }
};

const changePhoto = (direction: number) => {
  if (selectedPhotoIndex === null) return;

  const nextIndex = selectedPhotoIndex + direction;

  if (nextIndex >= 0 && nextIndex < allPhotos.length) {
    openPhoto(nextIndex);
  }
};

  const closePhoto = () => {
    setSelectedPhotoIndex(null);
    setFullImageUrl(null);
  };

  
  
  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.logo}>KLAYRIA</Text>
          <Text style={styles.headerLabel}>PROFIILI</Text>
        </View>

        {/* Profile picture */}
        <View style={styles.profileSection}>
          <View style={styles.avatarOuter}>
            <View style={styles.avatar}>
              <Text style={styles.avatarIcon}>🏺</Text>
            </View>
          </View>

          <Text style={styles.username}>{email}</Text>
          <Text style={styles.profileSubtitle}>
            OMA KERAMIIKKASTUDIO
          </Text>
        </View>

        {/* Statistics */}
        <View style={styles.statsCard}>
          <View style={styles.statIconCircle}>
            <Text style={styles.statIcon}>✳</Text>
          </View>

          <Text style={styles.statNumber}>
            {pieceCount !== null ? pieceCount : "–"}
          </Text>

          <Text style={styles.statLabel}>
            Keramiikkatyötä
          </Text>

          <View style={styles.statDivider} />

          <Text style={styles.statDescription}>
            Jokainen työ on ainutlaatuinen.
          </Text>
        </View>

        {/* Gallery header */}
        <View style={styles.galleryHeader}>
          <View>
            <Text style={styles.eyebrow}>OMA KOKOELMA</Text>
            <Text style={styles.galleryTitle}>Omat työt</Text>
          </View>

          <Text style={styles.photoCount}>
            {totalPhotos} kuvaa
          </Text>
        </View>

        {/* Filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          <FilterButton
            label="Kaikki"
            active={filter === "kaikki"}
            onPress={() => {
              setPage(0);
              setFilter("kaikki");
            }}
          />

          {ALL_STEP_TYPES.map((type) => (
            <FilterButton
              key={type}
              label={STEP_TYPE_LABELS[type]}
              active={filter === type}
              onPress={() => {
                setPage(0);
                setFilter(type);
              }}
            />
          ))}
        </ScrollView>

        {/* Gallery */}
        {loading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator color={colors.accent} size="large" />
            <Text style={styles.emptyText}>
              Ladataan kuviasi...
            </Text>
          </View>
        ) : allPhotos.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🏺</Text>
            <Text style={styles.emptyTitle}>
              {allPhotos.length === 0
                ? "Galleriasi odottaa"
                : "Ei kuvia tässä vaiheessa"}
            </Text>
            <Text style={styles.emptyText}>
              {allPhotos.length === 0
                ? "Lisää kuvia keramiikkatöidesi työvaiheisiin, niin ne ilmestyvät tänne."
                : "Valitse toinen työvaihe nähdäksesi lisää kuvia."}
            </Text>
          </View>
        ) : (
          <View style={styles.gallery}>
            {visiblePhotos.map((photo, index) => (
              <Pressable
                key={photo.id}
                style={styles.photoWrapper}
                onPress={() => openPhoto(page * PAGE_SIZE + index)}
              >
                <Image
                  source={{ uri: photo.image_url }}
                  style={styles.photo}
                  resizeMode="cover"
                />
                <View style={styles.photoCaption}>
                  <Text
                    style={styles.photoTitle}
                    numberOfLines={1}
                  >
                    {photo.piece_title}
                  </Text>
                  <Text style={styles.photoStep}>
                    {STEP_TYPE_LABELS[photo.step_type]}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}

        {totalPhotos > PAGE_SIZE && (
          <View style={styles.pagination}>
            <Pressable
              disabled={page === 0 || loading}
              onPress={() => setPage((p) => p - 1)}
              style={styles.pageButton}
            >
              <Text style={styles.pageButtonText}>‹</Text>
            </Pressable>

            <Text style={styles.pageLabel}>
              {page + 1} / {Math.ceil(totalPhotos / PAGE_SIZE)}
            </Text>

            <Pressable
              disabled={page + 1 >= Math.ceil(totalPhotos / PAGE_SIZE) || loading}
              onPress={() => setPage((p) => p + 1)}
              style={styles.pageButton}
            >
              <Text style={styles.pageButtonText}>›</Text>
            </Pressable>
          </View>
        )}

        <Pressable
          style={({ pressed }) => [
            styles.settingsButton,
            pressed && styles.pressed,
          ]}
          onPress={() => router.push("/settings")}
        >
          <Text style={styles.settingsIcon}>⚙</Text>
          <Text style={styles.settingsText}>Asetukset</Text>
          <Text style={styles.settingsArrow}>›</Text>
        </Pressable>

        {/* Logout */}
        <Pressable
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && styles.pressed,
          ]}
          onPress={signOut}
        >
          <Text style={styles.logoutText}>
            ↗  Kirjaudu ulos
          </Text>
        </Pressable>

        <Text style={styles.footer}>
          KLAYRIA · LUO OMAAN TAHTIISI
        </Text>
      </ScrollView>
      <Modal
        visible={selectedPhotoIndex !== null}
        transparent
        animationType="fade"
        onRequestClose={closePhoto}
        statusBarTranslucent
      >
        <View style={styles.imageModal}>
          <Pressable
            style={styles.modalClose}
            onPress={closePhoto}
          >
            <Text style={styles.modalCloseText}>✕</Text>
          </Pressable>

          {selectedPhotoIndex !== null && (
            <>
              <View style={styles.modalImageArea}>
                {fullImageLoading ? (
                  <ActivityIndicator size="large" color="#FFFFFF" />
                ) : (
                  <Image
                    source={{
                      uri:
                        fullImageUrl ??
                        allPhotos[selectedPhotoIndex]?.image_url,
                    }}
                    style={styles.fullImage}
                    resizeMode="contain"
                  />
                )}
              </View>

              <View style={styles.modalCaption}>
                <Text style={styles.modalTitle}>
                  {allPhotos[selectedPhotoIndex]?.piece_title}
                </Text>

                <Text style={styles.modalStep}>
                  {STEP_TYPE_LABELS[
                    allPhotos[selectedPhotoIndex]?.step_type
                  ]}
                </Text>
              </View>

              <View style={styles.modalNavigation}>
                <Pressable
                  onPress={() => changePhoto(-1)}
                  disabled={selectedPhotoIndex === 0}
                  style={styles.modalArrow}
                >
                  <Text style={styles.modalArrowText}>‹</Text>
                </Pressable>

                <Text style={styles.modalCounter}>
                  {selectedPhotoIndex + 1} / {allPhotos.length}
                </Text>

                <Pressable
                  onPress={() => changePhoto(1)}
                  disabled={selectedPhotoIndex === allPhotos.length - 1}
                  style={styles.modalArrow}
                >
                  <Text style={styles.modalArrowText}>›</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function FilterButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.filterButton,
        active && styles.filterButtonActive,
      ]}
    >
      <Text
        style={[
          styles.filterText,
          active && styles.filterTextActive,
        ]}
      >
        {label}
      </Text>
    </Pressable>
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
  },
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: 35,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  logo: {
    fontSize: 23,
    fontWeight: "700",
    letterSpacing: 5,
    color: colors.text,
  },
  headerLabel: {
    fontSize: 10,
    letterSpacing: 2,
    color: colors.textMuted,
  },

  profileSection: {
    alignItems: "center",
    paddingTop: 22,
    paddingBottom: 25,
  },
  avatarOuter: {
    width: 166,
    height: 166,
    borderRadius: 83,
    borderWidth: 2,
    borderColor: colors.accent,
    padding: 6,
    marginBottom: 19,
  },
  avatar: {
    flex: 1,
    borderRadius: 80,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarIcon: {
    fontSize: 68,
  },
  username: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
    textAlign: "center",
  },
  profileSubtitle: {
    fontSize: 9,
    letterSpacing: 2,
    color: colors.textMuted,
    marginTop: 8,
  },

  statsCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    paddingVertical: 20,
    marginBottom: 30,
  },
  statIconCircle: {
    width: 39,
    height: 39,
    borderRadius: 20,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  statIcon: {
    fontSize: 22,
    color: colors.accent,
  },
  statNumber: {
    fontSize: 39,
    fontWeight: "700",
    color: colors.text,
    marginTop: 7,
  },
  statLabel: {
    fontSize: 13,
    color: colors.textMuted,
  },
  statDivider: {
    width: "75%",
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 15,
  },
  statDescription: {
    fontSize: 11,
    color: colors.textMuted,
  },

  galleryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 15,
  },
  eyebrow: {
    fontSize: 9,
    letterSpacing: 2,
    color: colors.accent,
    fontWeight: "700",
    marginBottom: 4,
  },
  galleryTitle: {
    fontSize: 27,
    fontWeight: "700",
    color: colors.text,
  },
  photoCount: {
    fontSize: 11,
    color: colors.textMuted,
    marginBottom: 5,
  },

  filters: {
    gap: 8,
    paddingBottom: 17,
  },
  filterButton: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterButtonActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  filterText: {
    fontSize: 11,
    color: colors.text,
  },
  filterTextActive: {
    color: "#FFFFFF",
    fontWeight: "600",
  },

  gallery: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
    gap: 8,
  },
  photoWrapper: {
    width: "31.5%",
    marginBottom: 5,
  },
  photo: {
    width: "100%",
    aspectRatio: 0.85,
    borderRadius: 13,
    backgroundColor: colors.surfaceMuted,
  },
  photoCaption: {
    paddingTop: 6,
    paddingHorizontal: 2,
  },
  photoTitle: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.text,
  },
  photoStep: {
    fontSize: 9,
    color: colors.textMuted,
    marginTop: 2,
  },

  emptyState: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 35,
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 12,
    color: colors.textMuted,
    textAlign: "center",
    lineHeight: 19,
    marginTop: 8,
  },

  logoutButton: {
    marginTop: 25,
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 28,
    paddingVertical: 15,
    alignItems: "center",
  },
  logoutText: {
    color: colors.accent,
    fontWeight: "600",
    fontSize: 14,
  },
  pressed: {
    opacity: 0.6,
  },
  footer: {
    textAlign: "center",
    fontSize: 9,
    letterSpacing: 2,
    color: colors.textMuted,
    marginTop: 23,
  },
  settingsButton: {
  flexDirection: "row",
  alignItems: "center",
  padding: 16,
  backgroundColor: colors.surface,
  borderRadius: radius.md,
  borderWidth: 1,
  borderColor: colors.border,
  marginTop: 25,
  marginBottom: 10,
},
settingsIcon: {
  fontSize: 20,
  color: colors.accent,
  marginRight: 13,
},
settingsText: {
  flex: 1,
  fontSize: 14,
  fontWeight: "600",
  color: colors.text,
},
settingsArrow: {
  fontSize: 24,
  color: colors.textMuted,
},
pagination: {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  gap: 25,
  paddingVertical: 20,
},
pageButton: {
  width: 38,
  height: 38,
  borderRadius: 19,
  backgroundColor: colors.surface,
  borderWidth: 1,
  borderColor: colors.border,
  alignItems: "center",
  justifyContent: "center",
},
pageButtonText: {
  fontSize: 25,
  color: colors.accent,
},
pageLabel: {
  fontSize: 13,
  color: colors.text,
  fontWeight: "600",
},
imageModal: {
  flex: 1,
  backgroundColor: "rgba(25, 18, 13, 0.97)",
  justifyContent: "center",
  alignItems: "center",
  paddingHorizontal: 20,
  paddingTop: 45,
  paddingBottom: 30,
},
modalClose: {
  position: "absolute",
  top: 55,
  right: 22,
  zIndex: 2,
  width: 42,
  height: 42,
  borderRadius: 21,
  backgroundColor: "rgba(255,255,255,0.15)",
  alignItems: "center",
  justifyContent: "center",
},
modalCloseText: {
  color: "#FFFFFF",
  fontSize: 21,
},
modalImageArea: {
  flex: 1,
  width: "100%",
  justifyContent: "center",
  alignItems: "center",
},
fullImage: {
  width: "100%",
  height: "100%",
},
modalCaption: {
  alignItems: "center",
  paddingVertical: 15,
},
modalTitle: {
  color: "#FFFFFF",
  fontSize: 18,
  fontWeight: "600",
},
modalStep: {
  color: "#D8C6B3",
  fontSize: 13,
  marginTop: 5,
},
modalNavigation: {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  gap: 35,
},
modalArrow: {
  width: 42,
  height: 42,
  borderRadius: 21,
  backgroundColor: "rgba(255,255,255,0.15)",
  alignItems: "center",
  justifyContent: "center",
},
modalArrowText: {
  color: "#FFFFFF",
  fontSize: 30,
},
modalCounter: {
  color: "#FFFFFF",
  fontSize: 13,
},
});
