import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import {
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

const PAGE_SIZE = 12;

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [pieceCount, setPieceCount] = useState<number | null>(null);
  const [photos, setPhotos] = useState<ProfileGalleryPhoto[]>([]);
  const [filter, setFilter] = useState<GalleryFilter>("kaikki");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [totalPhotos, setTotalPhotos] = useState(0);

  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(null);
  const [fullImageUrl, setFullImageUrl] = useState<string | null>(null);
  const [fullImageLoading, setFullImageLoading] = useState(false);

  const selectedIndexRef = useRef<number | null>(null);
  const photosRef = useRef<ProfileGalleryPhoto[]>([]);
  const urlCacheRef = useRef<Record<string, string>>({});
  const requestIdRef = useRef(0);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      async function loadProfile() {
        setLoading(true);

        try {
          const [count, gallery] = await Promise.all([
            getPieceCount(),
            getProfileGalleryPhotos(
              page,
              PAGE_SIZE,
              filter === "kaikki" ? undefined : filter
            ),
          ]);

          if (!active) return;

          setPieceCount(count);
          setPhotos(gallery.photos);
          setTotalPhotos(gallery.total);
        } catch (error) {
          console.error("Profiilin lataaminen epäonnistui:", error);

          if (active) {
            setPhotos([]);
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
    }, [filter, page])
  );

  const email = user?.email ?? "Käyttäjä";

  const resolveFullUrl = useCallback(async (photo: ProfileGalleryPhoto) => {
    const cached = urlCacheRef.current[photo.storage_path];
    if (cached) {
      Image.prefetch(cached);
      return cached;
    }

    const url = await getProfilePhotoFullUrl(photo.storage_path);
    if (url) {
      urlCacheRef.current[photo.storage_path] = url;
      Image.prefetch(url);
    }
    return url;
  }, []);

  const prefetchNeighbors = useCallback(
    (index: number) => {
      const list = photosRef.current;
      [index - 1, index + 1].forEach((neighborIdx) => {
        const neighbor = list[neighborIdx];
        if (neighbor) {
          resolveFullUrl(neighbor).catch(() => {});
        }
      });
    },
    [resolveFullUrl]
  );

  const openPhoto = useCallback(
    async (index: number) => {
      const photo = photosRef.current[index];
      if (!photo) return;

      selectedIndexRef.current = index;
      setSelectedPhotoIndex(index);

      const cached = urlCacheRef.current[photo.storage_path];
      if (cached) {
        setFullImageUrl(cached);
        setFullImageLoading(false);
        Image.prefetch(cached);
        prefetchNeighbors(index);
        return;
      }

      setFullImageUrl(null);
      setFullImageLoading(true);

      const requestId = ++requestIdRef.current;

      try {
        const url = await resolveFullUrl(photo);

        if (requestId === requestIdRef.current) {
          setFullImageUrl(url);
        }
      } catch (error) {
        console.error("Suuren kuvan lataus epäonnistui:", error);
      } finally {
        if (requestId === requestIdRef.current) {
          setFullImageLoading(false);
        }
      }

      prefetchNeighbors(index);
    },
    [prefetchNeighbors, resolveFullUrl]
  );

  const changePhoto = useCallback(
    (direction: number) => {
      const currentIndex = selectedIndexRef.current;
      if (currentIndex === null) return;

      const nextIndex = currentIndex + direction;

      if (nextIndex >= 0 && nextIndex < photosRef.current.length) {
        openPhoto(nextIndex);
      }
    },
    [openPhoto]
  );

  const changePhotoRef = useRef(changePhoto);

  useEffect(() => {
    changePhotoRef.current = changePhoto;
  }, [changePhoto]);

  const swipeGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetX([-15, 15])
        .failOffsetY([-15, 15])
        .onEnd((event) => {
          if (event.translationX < -50 || event.velocityX < -500) {
            changePhotoRef.current(1);
          } else if (event.translationX > 50 || event.velocityX > 500) {
            changePhotoRef.current(-1);
          }
        })
        .runOnJS(true),
    []
  );

  const closePhoto = () => {
    requestIdRef.current++;
    selectedIndexRef.current = null;
    setSelectedPhotoIndex(null);
    setFullImageUrl(null);
    setFullImageLoading(false);
  };

  const selectedPhoto =
    selectedPhotoIndex !== null ? photos[selectedPhotoIndex] : undefined;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: 35 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.logo}>KLAYRIA</Text>
          <Text style={styles.headerLabel}>PROFIILI</Text>
        </View>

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

        <View style={styles.statsCard}>
          <View style={styles.statIconCircle}>
            <Text style={styles.statIcon}>✳</Text>
          </View>

          <Text style={styles.statNumber}>
            {pieceCount !== null ? pieceCount : "–"}
          </Text>

          <Text style={styles.statLabel}>Keramiikkatyötä</Text>
        </View>

        <View style={styles.galleryHeader}>
          <View>
            <Text style={styles.eyebrow}>OMA KOKOELMA</Text>
            <Text style={styles.galleryTitle}>Omat työt</Text>
          </View>

          <Text style={styles.photoCount}>{totalPhotos} kuvaa</Text>
        </View>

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

        {loading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator color={colors.accent} size="large" />
            <Text style={styles.emptyText}>Ladataan kuviasi...</Text>
          </View>
        ) : photos.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>🏺</Text>
            <Text style={styles.emptyTitle}>Galleriasi odottaa</Text>
            <Text style={styles.emptyText}>
              Lisää kuvia keramiikkatöidesi työvaiheisiin,
              niin ne ilmestyvät tänne.
            </Text>
          </View>
        ) : (
          <View style={styles.gallery}>
            {photos.map((photo, index) => (
              <Pressable
                key={photo.id}
                style={styles.photoWrapper}
                onPress={() => openPhoto(index)}
              >
                <Image
                  source={{ uri: photo.image_url }}
                  style={styles.photo}
                  resizeMode="cover"
                />

                <View style={styles.photoCaption}>
                  <Text style={styles.photoTitle} numberOfLines={1}>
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
              disabled={
                page + 1 >= Math.ceil(totalPhotos / PAGE_SIZE) || loading
              }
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

        <Pressable
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && styles.pressed,
          ]}
          onPress={signOut}
        >
          <Text style={styles.logoutText}>↗  Kirjaudu ulos</Text>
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
        <GestureHandlerRootView
          style={[
            styles.imageModal,
            {
              paddingTop: Math.max(45, insets.top + 12),
              paddingBottom: Math.max(30, insets.bottom + 12),
            },
          ]}
        >
          <Pressable
            style={[
              styles.modalClose,
              { top: Math.max(55, insets.top + 16) },
            ]}
            onPress={closePhoto}
          >
            <Text style={styles.modalCloseText}>✕</Text>
          </Pressable>

          {selectedPhotoIndex !== null && selectedPhoto && (
            <GestureDetector gesture={swipeGesture}>
              <View
                style={{
                  flex: 1,
                  width: "100%",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <View style={styles.modalImageArea}>
                  <Image
                    source={{
                      uri: fullImageUrl ?? selectedPhoto.image_url,
                    }}
                    style={styles.fullImage}
                    resizeMode="contain"
                  />
                  {fullImageLoading && !fullImageUrl && (
                    <ActivityIndicator
                      size="large"
                      color="#FFFFFF"
                      style={styles.modalLoaderOverlay}
                    />
                  )}
                </View>

                <View style={styles.modalCaption}>
                  <Text style={styles.modalTitle}>
                    {selectedPhoto.piece_title}
                  </Text>

                  <Text style={styles.modalStep}>
                    {STEP_TYPE_LABELS[selectedPhoto.step_type]}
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
                    {selectedPhotoIndex + 1} / {photos.length}
                  </Text>

                  <Pressable
                    onPress={() => changePhoto(1)}
                    disabled={selectedPhotoIndex === photos.length - 1}
                    style={styles.modalArrow}
                  >
                    <Text style={styles.modalArrowText}>›</Text>
                  </Pressable>
                </View>
              </View>
            </GestureDetector>
          )}
        </GestureHandlerRootView>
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
  modalLoaderOverlay: {
    position: "absolute",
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