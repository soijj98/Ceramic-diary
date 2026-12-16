import { useEffect } from "react";
import { Pressable, Text } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { colors } from "@/constants/theme";
import { GestureHandlerRootView } from "react-native-gesture-handler";

function RootLayoutNav() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const currentRoute = segments[0];

    const inAuthGroup = currentRoute === "(auth)";

    const isPublicRoute = [
      "login",
      "signup",
      "forgot-password",
      "reset-password",
    ].includes(currentRoute ?? "");

    const isResetPassword = currentRoute === "reset-password";

    if (!session && !inAuthGroup && !isPublicRoute) {
      router.replace("/login");
    } else if (
      session &&
      (inAuthGroup || isPublicRoute) &&
      !isResetPassword
    ) {
      router.replace("/(tabs)");
    }
  }, [session, loading, segments]);

  if (loading) return null;

  return (
    <Stack
      screenOptions={({ navigation }) => ({
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTintColor: colors.accent,
        headerTitleStyle: {
          fontWeight: "700",
          fontSize: 17,
          color: colors.text,
        },
        headerTitleAlign: "center",
        contentStyle: { backgroundColor: colors.background },
        headerLeft: ({ canGoBack }) =>
          canGoBack ? (
            <Pressable
              onPress={() => navigation.goBack()}
              hitSlop={8}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                paddingVertical: 4,
              }}
            >
              <Ionicons
                name="chevron-back"
                size={22}
                color={colors.accent}
              />
              <Text
                style={{
                  color: colors.accent,
                  fontSize: 15,
                  fontWeight: "600",
                }}
              >
                Takaisin
              </Text>
            </Pressable>
          ) : null,
      })}
    >
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="piece/new" options={{ title: "Uusi työ" }} />
      <Stack.Screen name="piece/[id]/index" options={{ title: "Työ" }} />
      <Stack.Screen name="piece/[id]/edit" options={{ title: "Muokkaa työtä" }} />
      <Stack.Screen name="piece/[id]/add-step" options={{ title: "Lisää vaihe" }} />
      <Stack.Screen name="piece/[id]/edit-step/[stepId]" options={{ title: "Muokkaa vaihetta" }} />
      <Stack.Screen name="settings" options={{ title: "Asetukset" }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <StatusBar style="dark" />
          <RootLayoutNav />
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}