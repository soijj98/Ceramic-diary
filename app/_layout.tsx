import { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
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

  // Odotetaan istunnon tarkistusta ennen ensimmäistä reititystä, jotta
  // käyttäjä ei näe välähdystä kirjautumisnäkymästä jos istunto on jo
  // voimassa (tai päinvastoin).
  if (loading) return null;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: "600" },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="piece/new" options={{ headerShown: false }} />
      <Stack.Screen name="piece/[id]/index" options={{ title: "Työ" }} />
      <Stack.Screen name="piece/[id]/add-step" options={{ headerShown: false }} />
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
