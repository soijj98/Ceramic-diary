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
import { StepWithPhotos } from "@/types";
import { StepTypeBadge } from "@/components/StepTypeBadge";
import { colors, radius, spacing } from "@/constants/theme";
import { photoUrl } from "@/lib/supabase";

const MAX_VISIBLE_PHOTOS = 6;
const THUMB_WIDTH = 148;
const THUMB_HEIGHT = 168;

type Props = {
  step: StepWithPhotos;
  onEdit: () => void;
  onDelete: () => void;
};

type PhotoEntry = StepWithPhotos["photos"][number];

function StepPhotoImage({
  storagePath,
  width,
  height,
  cachedUrl,
  onResolvedUrl,
  onPress,
}: {
  storagePath: string;
  width: number;
  height: number;
  cachedUrl?: string;
  onResolvedUrl: (storagePath: string, url: string) => void;
  onPress: () => void;
}) {
  const [url, setUrl] = useState<string | null>(cachedUrl ?? null);

  useEffect(() => {
    if (cachedUrl) {
      setUrl(cachedUrl);
      return;
    }

    let active = true;

    async function loadPhoto() {
      try {
        const signedUrl = await photoUrl(storagePath);
        if (active && signedUrl) {
          setUrl(signedUrl);
          onResolvedUrl(storagePath, signedUrl);
        }
      } catch (error) {
        console.error("Kuvan lataus epäonnistui:", error);
      }
    }

    loadPhoto();

    return () => {
      active = false;
    };
  }, [storagePath, cachedUrl, onResolvedUrl]);

  if (!url) {
    return (
      <View
        style={[
          styles.photoPlaceholder,
          { width, height },
        ]}
      />
    );
  }

  return (
    <Pressable onPress={onPress} style={styles.photoButton}>
      <Image
        source={{ uri: url }}
        style={[styles.photo, { width, height }]}
        resizeMode="contain"
      />
    </Pressable>
  );
}

export function StepCard({ step, onEdit, onDelete }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [showAllPhotos, setShowAllPhotos] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(null);
  const [fullImageUrl, setFullImageUrl] = useState<string | null>(null);
  const [fullImageLoading, setFullImageLoading] = useState(false);
  const [urlSnapshot, setUrlSnapshot] = useState<Record<string, string>>({});

  const selectedIndexRef = useRef<number | null>(null);
  const photosRef = useRef<PhotoEntry[]>([]);
  const urlCacheRef = useRef<Record<string, string>>({});
  const requestIdRef = useRef(0);

  const visiblePhotos = useMemo(() => {
    if (showAllPhotos || step.photos.length <= MAX_VISIBLE_PHOTOS) {
      return step.photos;
    }
    return step.photos.slice(0, MAX_VISIBLE_PHOTOS);
  }, [step.photos, showAllPhotos]);

  useEffect(() => {
    photosRef.current = step.photos;
  }, [step.photos]);

  const registerResolvedUrl = useCallback((storagePath: string, url: string) => {
    if (!url) return;
    urlCacheRef.current[storagePath] = url;
    setUrlSnapshot((prev) =>
      prev[storagePath] === url ? prev : { ...prev, [storagePath]: url }
    );
  }, []);

  const resolveFullUrl = useCallback(
    async (storagePath: string) => {
      const cached = urlCacheRef.current[storagePath];
      if (cached) {
        Image.prefetch(cached);
        return cached;
      }

      const url = await photoUrl(storagePath);
      if (url) {
        registerResolvedUrl(storagePath, url);
        Image.prefetch(url);
      }
      return url;
    },
    [registerResolvedUrl]
  );

  const prefetchNeighbors = useCallback(
    (index: number) => {
      const list = photosRef.current;
      [index - 1, index + 1].forEach((neighborIdx) => {
        const neighbor = list[neighborIdx];
        if (neighbor) {
          resolveFullUrl(neighbor.storage_path).catch(() => {});
        }
      });
    },
    [resolveFullUrl]
  );

  const openPhotoAtIndex = useCallback(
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
        const url = await resolveFullUrl(photo.storage_path);
        if (requestId === requestIdRef.current) {
          setFullImageUrl(url);
        }
      } catch (error) {
        console.error("Ison kuvan lataus epäonnistui:", error);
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
        openPhotoAtIndex(nextIndex);
      }
    },
    [openPhotoAtIndex]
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

  const date = new Date(step.created_at).toLocaleDateString("fi-FI");

  const details = [
    step.weight_g != null ? `Paino: ${step.weight_g} g` : null,
    step.kiln_temp_c != null
      ? `Uunilämpötila: ${step.kiln_temp_c} °C`
      : null,
    step.firing_program
      ? `Poltto-ohjelma: ${step.firing_program}`
      : null,
    step.glaze_name
      ? `Lasite / enkooppi: ${step.glaze_name}`
      : null,
    step.glaze_application_method
      ? `Levitystapa: ${step.glaze_application_method}`
      : null,
  ].filter((value): value is string => value !== null);

  //const lineCount = (step.note?.match(/\n/g)?.length ?? 0) + 1;
  const hasMore =
    (step.note?.length ?? 0) > 110 || details.length > 0;

  const selectedPhoto =
    selectedPhotoIndex !== null ? step.photos[selectedPhotoIndex] : undefined;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <StepTypeBadge type={step.step_type} />

        <View style={styles.headerRight}>
          <Text style={styles.date}>{date}</Text>

          <Pressable
            onPress={() => setMenuOpen(!menuOpen)}
            style={styles.menuButton}
            hitSlop={8}
          >
            <Text style={styles.menuIcon}>⋯</Text>
          </Pressable>
        </View>
      </View>

      {menuOpen && (
        <View style={styles.menu}>
          <Pressable
            style={styles.menuItem}
            onPress={() => {
              setMenuOpen(false);
              onEdit();
            }}
          >
            <Text style={styles.menuText}>✎ Muokkaa</Text>
          </Pressable>

          <Pressable
            style={styles.menuItem}
            onPress={() => {
              setMenuOpen(false);
              onDelete();
            }}
          >
            <Text style={styles.deleteText}>Poista vaihe</Text>
          </Pressable>
        </View>
      )}

      {visiblePhotos.length > 0 && (
        <View style={styles.gallerySection}>
          <ScrollView
            horizontal
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.carouselContent}
          >
            {visiblePhotos.map((photo, index) => (
              <StepPhotoImage
                key={photo.id}
                storagePath={photo.storage_path}
                width={THUMB_WIDTH}
                height={THUMB_HEIGHT}
                cachedUrl={urlSnapshot[photo.storage_path]}
                onResolvedUrl={registerResolvedUrl}
                onPress={() => openPhotoAtIndex(index)}
              />
            ))}
          </ScrollView>

          {step.photos.length > MAX_VISIBLE_PHOTOS && (
            <Pressable
              style={styles.photoToggleButton}
              onPress={() => setShowAllPhotos((prev) => !prev)}
            >
              <Text style={styles.photoToggleText}>
                {showAllPhotos
                  ? "Näytä vähemmän kuvia ▲"
                  : `Näytä kaikki kuvat (${step.photos.length}) ▼`}
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {!!step.note && (
        <Text
          style={styles.note}
          
        >
          {step.note}
        </Text>
      )}

      {expanded && details.length > 0 && (
        <View style={styles.detailsBox}>
          {details.map((detail, index) => (
            <Text key={index} style={styles.detail}>
              {detail}
            </Text>
          ))}
        </View>
      )}

      {hasMore && (
        <Pressable
          style={styles.expandButton}
          onPress={() => setExpanded(!expanded)}
        >
          <Text style={styles.expandText}>
            {expanded ? "Näytä vähemmän ▲" : "Näytä kaikki tiedot ▼"}
          </Text>
        </Pressable>
      )}

      <Modal
        visible={selectedPhotoIndex !== null}
        transparent
        animationType="fade"
        onRequestClose={closePhoto}
        statusBarTranslucent
      >
        <GestureHandlerRootView style={styles.fullscreen}>
          <Pressable style={styles.closeButton} onPress={closePhoto}>
            <Text style={styles.closeText}>✕ Sulje</Text>
          </Pressable>

          {selectedPhotoIndex !== null && selectedPhoto && (
            <GestureDetector gesture={swipeGesture}>
              <View style={styles.modalBody}>
                <View style={styles.modalImageArea}>
                  <Image
                    source={{
                      uri:
                        fullImageUrl ??
                        urlSnapshot[selectedPhoto.storage_path],
                    }}
                    style={styles.fullscreenImage}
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

                <View style={styles.modalNavigation}>
                  <Pressable
                    onPress={() => changePhoto(-1)}
                    disabled={selectedPhotoIndex === 0}
                    style={styles.modalArrow}
                  >
                    <Text style={styles.modalArrowText}>‹</Text>
                  </Pressable>

                  <Text style={styles.modalCounter}>
                    {selectedPhotoIndex + 1} / {step.photos.length}
                  </Text>

                  <Pressable
                    onPress={() => changePhoto(1)}
                    disabled={selectedPhotoIndex === step.photos.length - 1}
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
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
    overflow: "hidden",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  date: {
    fontSize: 12,
    color: colors.textMuted,
  },
  menuButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  menuIcon: {
    fontSize: 25,
    fontWeight: "700",
    color: colors.text,
  },
  menu: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  menuItem: {
    padding: spacing.md,
  },
  menuText: {
    color: colors.text,
    fontWeight: "600",
  },
  deleteText: {
    color: colors.danger,
    fontWeight: "600",
  },
  gallerySection: {
    marginTop: spacing.md,
  },
  carouselContent: {
    gap: spacing.sm,
  },
  photoButton: {
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    overflow: "hidden",
  },
  photo: {
    borderRadius: radius.sm - 2,
  },
  photoPlaceholder: {
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
  },
  photoToggleButton: {
    alignItems: "center",
    paddingTop: spacing.sm,
  },
  photoToggleText: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: "600",
  },
  note: {
    fontSize: 15,
    color: colors.text,
    marginTop: spacing.md,
    lineHeight: 21,
  },
  detailsBox: {
    marginTop: spacing.md,
    gap: spacing.xs,
    padding: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.sm,
  },
  detail: {
    fontSize: 13,
    color: colors.text,
    lineHeight: 20,
  },
  expandButton: {
    alignItems: "center",
    paddingVertical: spacing.sm,
    marginTop: spacing.sm,
  },
  expandText: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: "600",
  },
  fullscreen: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 45,
    paddingBottom: 30,
  },
  modalBody: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  modalImageArea: {
    flex: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  modalLoaderOverlay: {
    position: "absolute",
  },
  fullscreenImage: {
    width: "100%",
    height: "85%",
  },
  closeButton: {
    position: "absolute",
    top: 45,
    right: 20,
    zIndex: 10,
    padding: 12,
  },
  closeText: {
    color: "white",
    fontSize: 16,
    fontWeight: "700",
  },
  modalNavigation: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 32,
    marginTop: 12,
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
    fontSize: 28,
  },
  modalCounter: {
    color: "#FFFFFF",
    fontSize: 13,
  },
});