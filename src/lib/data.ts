import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from 'expo-image-manipulator'
import { supabase, STORAGE_BUCKET } from "@/lib/supabase";
import { Idea, Piece, PieceStatus, Step, StepPhoto, StepType, StepWithPhotos } from "@/types";
import * as FileSystem from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";

// ---- Pieces ----

export async function listPieces(status?: PieceStatus): Promise<Piece[]> {
  let query = supabase.from("pieces").select("*").order("created_at", { ascending: false });
  if (status) query = query.eq("status", status);
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function getPiece(id: string): Promise<Piece> {
  const { data, error } = await supabase.from("pieces").select("*").eq("id", id).single();
  if (error) throw error;
  return data;
}

export async function createPiece(input: {
  title: string;
  description?: string;
  clay_type?: string;
  start_weight_g?: number;
}): Promise<Piece> {
  const { data, error } = await supabase
    .from("pieces")
    .insert({ ...input, status: "luonnos" })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updatePieceStatus(id: string, status: PieceStatus): Promise<void> {
  const { error } = await supabase.from("pieces").update({ status }).eq("id", id);
  if (error) throw error;
}

export async function updatePiece(
  pieceId: string,
  input: Partial<
    Pick<
      Piece,
      "title" | "description" | "clay_type" | "start_weight_g"
    >
  >
): Promise<Piece> {
  const { data, error } = await supabase
    .from("pieces")
    .update(input)
    .eq("id", pieceId)
    .select()
    .single();

  if (error) throw error;

  return data as Piece;
}

export async function getLatestPiecePhotoPath(
  pieceId: string
): Promise<string | null> {
  const { data: steps, error: stepsError } = await supabase
    .from("steps")
    .select("id")
    .eq("piece_id", pieceId);

  if (stepsError) throw stepsError;

  if (!steps || steps.length === 0) {
    return null;
  }

  const stepIds = steps.map((step) => step.id);

  const { data: photos, error: photosError } = await supabase
    .from("step_photos")
    .select("storage_path")
    .in("step_id", stepIds)
    .order("created_at", { ascending: false })
    .limit(1);

  if (photosError) throw photosError;

  return photos?.[0]?.storage_path ?? null;
}

export async function deletePiece(pieceId: string): Promise<void> {
  // 1. Haetaan työn vaiheet
  const { data: steps, error: stepsError } = await supabase
    .from("steps")
    .select("id")
    .eq("piece_id", pieceId);

  if (stepsError) throw stepsError;

  const stepIds = (steps ?? []).map((step) => step.id);

  if (stepIds.length > 0) {
    // 2. Haetaan vaiheisiin liittyvät kuvat
    const { data: photos, error: photosError } = await supabase
      .from("step_photos")
      .select("storage_path")
      .in("step_id", stepIds);

    if (photosError) throw photosError;

    // 3. Poistetaan kuvat Storagesta
    if (photos && photos.length > 0) {
      const paths = photos
        .map((photo) => photo.storage_path)
        .filter((p): p is string => Boolean(p));

      if (paths.length > 0) {
        const { error: storageError } = await supabase.storage
          .from(STORAGE_BUCKET)
          .remove(paths);

        if (storageError) throw storageError;
      }
    }

    // 4. Poistetaan step_photos-rivit ja steps-rivit
    const { error: photoRowsError } = await supabase
      .from("step_photos")
      .delete()
      .in("step_id", stepIds);

    if (photoRowsError) throw photoRowsError;

    const { error: stepsDeleteError } = await supabase
      .from("steps")
      .delete()
      .eq("piece_id", pieceId);

    if (stepsDeleteError) throw stepsDeleteError;
  }

  // 5. Lopuksi poistetaan itse työ
  const { error: pieceError } = await supabase
    .from("pieces")
    .delete()
    .eq("id", pieceId);

  if (pieceError) throw pieceError;
}

// ---- Steps ----

export async function listStepsWithPhotos(pieceId: string): Promise<StepWithPhotos[]> {
  const { data: steps, error } = await supabase
    .from("steps")
    .select("*")
    .eq("piece_id", pieceId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  if (!steps || steps.length === 0) return [];

  const { data: photos, error: photosError } = await supabase
    .from("step_photos")
    .select("*")
    .in("step_id", steps.map((s) => s.id));
  if (photosError) throw photosError;

  return steps.map((step) => ({
    ...step,
    photos: (photos ?? []).filter((p: StepPhoto) => p.step_id === step.id),
  }));
}

export async function createStep(input: {
  piece_id: string;
  step_type: StepType;
  note?: string;
  weight_g?: number;
  kiln_temp_c?: number;
  firing_program?: string;
  glaze_name?: string;
  glaze_application_method?: string;
}): Promise<Step> {
  const { data, error } = await supabase.from("steps").insert(input).select().single();
  if (error) throw error;
  return data;
}


export async function deleteStep(stepId: string): Promise<void> {
  // Haetaan ensin kuvat
  const { data: photos, error: photosError } = await supabase
    .from("step_photos")
    .select("storage_path")
    .eq("step_id", stepId);

  if (photosError) throw photosError;

  // Poistetaan kuvat Storagesta
  if (photos && photos.length > 0) {
    const paths = photos.map((photo) => photo.storage_path);

    const { error: storageError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .remove(paths);

    if (storageError) throw storageError;
  }

  // Poistetaan step_photos-rivit
  const { error: photoRowsError } = await supabase
    .from("step_photos")
    .delete()
    .eq("step_id", stepId);

  if (photoRowsError) throw photoRowsError;

  // Lopuksi poistetaan itse vaihe
  const { error: stepError } = await supabase
    .from("steps")
    .delete()
    .eq("id", stepId);

  if (stepError) throw stepError;
}

async function preparePhoto(uri: string): Promise<string> {
  const context = ImageManipulator.ImageManipulator.manipulate(uri);

  context.resize({ width: 1080 });

  const image = await context.renderAsync();

  const result = await image.saveAsync({
    compress: 0.7,
    format: ImageManipulator.SaveFormat.JPEG,
  });

  return result.uri;
}

export async function pickPhotos(): Promise<string[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.7,
    allowsMultipleSelection: true,
    selectionLimit: 0,
  });

  if (result.canceled) return [];

  return Promise.all(
    result.assets.map((asset) => preparePhoto(asset.uri))
  );
}

export async function pickPhoto(): Promise<string | null> {
  const photos = await pickPhotos();
  return photos[0] ?? null;
}

export async function takePhoto(): Promise<string | null> {
  const permission =
    await ImagePicker.requestCameraPermissionsAsync();

  if (!permission.granted) {
    throw new Error("Kameran käyttö vaatii käyttöluvan.");
  }

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    quality: 0.7,
  });

  if (result.canceled) return null;

  return preparePhoto(result.assets[0].uri);
}



export async function uploadStepPhoto(
  stepId: string,
  ownerId: string,
  uri: string
): Promise<StepPhoto> {
  let fileExt = "jpg";

  if (uri.startsWith("data:image")) {
    const mimeType = uri.split(";")[0].split(":")[1];
    fileExt = mimeType.split("/")[1] || "jpg";
  } else {
    fileExt = uri.split(".").pop()?.split("?")[0] ?? "jpg";
  }

  const storagePath = `${ownerId}/${stepId}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}.${fileExt}`;

  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  const arrayBuffer = decode(base64);

  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, arrayBuffer, {
      contentType: `image/${fileExt}`,
      upsert: false,
    });

  if (uploadError) {
    throw uploadError;
  }

  const { data, error } = await supabase
    .from("step_photos")
    .insert({
      step_id: stepId,
      storage_path: storagePath,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}


export async function getStepWithPhotos(
  stepId: string
): Promise<StepWithPhotos> {
  const { data: step, error: stepError } = await supabase
    .from("steps")
    .select("*")
    .eq("id", stepId)
    .single();

    if (stepError) throw stepError;

    const { data: photos, error: photosError } = await supabase
      .from("step_photos")
      .select("*")
      .eq("step_id", stepId)
      .order("created_at", { ascending: true });

      if (photosError) throw photosError;

      return {
        ...step,
        photos: photos ?? [],
      };
}

export async function updateStep(
  stepId: string,
  input: Partial<Omit<Step, "id" | "piece_id" | "created_at">>
): Promise<Step> {
  const { data, error } = await supabase
    .from("steps")
    .update(input)
    .eq("id", stepId)
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function deleteStepPhoto(photo: StepPhoto) {
  const { error: storageError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .remove([photo.storage_path]);

  if (storageError) throw storageError;

  const { error: dbError } = await supabase
    .from("step_photos")
    .delete()
    .eq("id", photo.id);

  if (dbError) throw dbError;
}



// ---- Ideas ----

export async function listIdeas(): Promise<Idea[]> {
  const { data, error } = await supabase
    .from("ideas")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createIdea(input: {
  title: string;
  note?: string;
  link?: string;
}): Promise<Idea> {
  const { data, error } = await supabase.from("ideas").insert(input).select().single();
  if (error) throw error;
  return data;
}



export interface ProfileGalleryPhoto {
  id: string;
  storage_path: string;
  image_url: string;
  step_type: StepType;
  piece_id: string;
  piece_title: string;
  created_at: string;
}

export async function getPieceCount(): Promise<number> {
  const { count, error } = await supabase
    .from("pieces")
    .select("*", { count: "exact", head: true });

  if (error) throw error;

  return count ?? 0;
}

export async function getProfileGalleryPhotos(
  page: number = 0,
  pageSize: number = 12,
  stepType?: StepType
): Promise<{ photos: ProfileGalleryPhoto[]; total: number }> {

  let query = supabase
    .from("step_photos")
    .select(
      `
        id,
        storage_path,
        created_at,
        steps!inner (
          piece_id,
          step_type,
          pieces (
            title
          )
        )
      `,
      { count: "exact" }
    )
    .order("created_at", { ascending: false });

  if (stepType) {
    query = query.eq("steps.step_type", stepType);
  }

  const { data, error, count } = await query.range(
    page * pageSize,
    page * pageSize + pageSize - 1
  );

  if (error) throw error;

  const rows = (data ?? []) as unknown as Array<{
    id: string;
    storage_path: string;
    created_at: string;
    steps: {
      piece_id: string;
      step_type: StepType;
      pieces: { title: string } | null;
    };
  }>;

  const photos = await Promise.all(
    rows.map(async (photo) => {
      const { data: signed, error: signedError } =
        await supabase.storage
          .from(STORAGE_BUCKET)
          .createSignedUrl(
            photo.storage_path,
            3600,
            {
              transform: {
                width: 400,
                height: 480,
                resize: "cover",
                quality: 65,
              },
            }
          );

      if (signedError) {
        console.warn("Kuvan lataus epäonnistui:", signedError.message);
        return null;
      }

      return {
        id: photo.id,
        storage_path: photo.storage_path,
        image_url: signed.signedUrl,
        step_type: photo.steps.step_type,
        piece_id: photo.steps.piece_id,
        piece_title: photo.steps.pieces?.title ?? "Nimetön työ",
        created_at: photo.created_at,
      };
    })
  );

  return {
    photos: photos.filter(
      (photo): photo is ProfileGalleryPhoto => photo !== null
    ),
    total: count ?? 0,
  };
}

export async function getProfilePhotoFullUrl(
  storagePath: string
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(storagePath, 3600, {
      transform: {
        width: 1600,
        height: 1920,
        resize: "contain",
        quality: 85,
      },
    });

  if (error) throw error;

  return data.signedUrl;
}
