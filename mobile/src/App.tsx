import React, { useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { mobileApi, setToken } from "./api/client";
import { ScamShieldProtection } from "./native/ScamShieldProtection";
import { PhoneAuthScreen } from "./screens/PhoneAuthScreen";

const Tab = createBottomTabNavigator();

function ScannerTab() {
  const [text, setText] = useState("");
  const [result, setResult] = useState<string | null>(null);

  const scan = async () => {
    try {
      const isUrl = /^https?:\/\//i.test(text.trim());
      const res = isUrl ? await mobileApi.analyzeUrl(text.trim()) : await mobileApi.analyzeText(text.trim());
      setResult(`${res.risk_level} (${Math.round(res.risk_score)}/100): ${res.explanation}`);
    } catch (e: any) {
      setResult(e?.message || "Scan failed");
    }
  };

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>AI Threat Scanner</Text>
      <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        multiline
        placeholder="Paste SMS, message, or URL..."
        placeholderTextColor="#64748b"
      />
      <TouchableOpacity style={styles.btn} onPress={scan}>
        <Text style={styles.btnText}>Analyze Now</Text>
      </TouchableOpacity>
      {result && <Text style={styles.result}>{result}</Text>}
    </View>
  );
}

function SettingsTab({ onLogout }: { onLogout: () => void }) {
  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>Permissions & Privacy</Text>
      <TouchableOpacity style={styles.btnOutline} onPress={() => ScamShieldProtection.requestCallScreeningRole()}>
        <Text style={styles.btnText}>Enable Call Screening Role</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.btnOutline} onPress={() => ScamShieldProtection.openNotificationListenerSettings()}>
        <Text style={styles.btnText}>Notification Listener Settings</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.btn, { backgroundColor: "#ef4444", marginTop: 20 }]}
        onPress={async () => {
          await mobileApi.logout().catch(() => {});
          await setToken(null);
          onLogout();
        }}
      >
        <Text style={styles.btnText}>Sign Out</Text>
      </TouchableOpacity>
    </View>
  );
}

export default function App() {
  const [authed, setAuthed] = useState(false);

  if (!authed) {
    return <PhoneAuthScreen onAuthenticated={() => setAuthed(true)} />;
  }

  return (
    <NavigationContainer>
      <Tab.Navigator screenOptions={{ headerShown: false, tabBarStyle: { backgroundColor: "#0c162d" } }}>
        <Tab.Screen name="Scanner" component={ScannerTab} />
        <Tab.Screen name="Settings">{() => <SettingsTab onLogout={() => setAuthed(false)} />}</Tab.Screen>
      </Tab.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#050b18", padding: 20, paddingTop: 48 },
  heading: { color: "#f8fafc", fontSize: 22, fontWeight: "700", marginBottom: 16 },
  input: {
    backgroundColor: "#0c162d",
    borderColor: "#1e293b",
    borderWidth: 1,
    borderRadius: 12,
    color: "#f8fafc",
    padding: 12,
    minHeight: 100,
    marginBottom: 12,
  },
  btn: { backgroundColor: "#3b82f6", borderRadius: 12, padding: 14, alignItems: "center", marginBottom: 10 },
  btnOutline: {
    borderColor: "#3b82f6",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
    marginBottom: 10,
  },
  btnText: { color: "#ffffff", fontWeight: "600" },
  result: { color: "#38bdf8", marginTop: 14, fontSize: 13 },
});
