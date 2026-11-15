import React, { useState } from 'react';
import { StyleSheet, Text, View, ImageBackground, Pressable, TextInput, Alert, ActivityIndicator, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as SecureStore from "expo-secure-store";
import { API_URL } from '../../config';

// Component หลักของหน้ากรอกรหัสผ่านเพื่อเข้าสู่ระบบ (พร้อมตัวเลือกลืมรหัสผ่าน)
export default function LoginPassword({ navigation, route, onLoginSuccess }) {
  const { email } = route.params || {}; // รับค่าอีเมลจากหน้า Login

  // State เก็บข้อมูลในหน้าจอ
  const [password, setPassword] = useState(''); // เก็บรหัสผ่านที่ผู้ใช้กรอก
  const [showPassword, setShowPassword] = useState(false); // สถานะเปิด/ปิดการแสดงรหัสผ่าน
  const [loading, setLoading] = useState(false); // สถานะกำลังตรวจสอบการเข้าสู่ระบบ
  const [loadingOtp, setLoadingOtp] = useState(false); // สถานะกำลังส่งรหัส OTP กรณีลืมรหัสผ่าน

  // ฟังก์ชันตรวจสอบรหัสผ่านและเข้าสู่ระบบ
  const handleLogin = async () => {
    if (!password) return Alert.alert("แจ้งเตือน", "กรุณากรอกรหัสผ่าน");

    setLoading(true); // เปิดตัวหมุนกำลังเข้าสู่ระบบ
    try {
      const response = await fetch(`${API_URL}/login`, {
        method: "POST", // ยิง API เข้าสู่ระบบด้วยอีเมลและรหัสผ่าน
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json();

      if (response.ok) {
        // บันทึก Token บัญชีผู้ใช้ และข้อมูลโปรไฟล์ลงในหน่วยความจำปลอดภัยของเครื่อง
        await SecureStore.setItemAsync("token", result.token);
        await SecureStore.setItemAsync("user", JSON.stringify(result.user));
        if (result.profile) await SecureStore.setItemAsync("pet_owners", JSON.stringify(result.profile));
        if (onLoginSuccess) onLoginSuccess(); // แจ้ง App หลักให้เปลี่ยนไปยังหน้าใช้งานหลัก
      } else {
        Alert.alert("ล็อกอินไม่สำเร็จ", result.message);
      }
    } catch (error) {
      Alert.alert("Error", "เชื่อมต่อ Server ไม่ได้");
    } finally {
      setLoading(false); // ปิดตัวหมุนกำลังเข้าสู่ระบบ
    }
  };

  // ฟังก์ชันขอรหัส OTP ทางอีเมลเมื่อผู้ใช้กดลืมรหัสผ่าน
  const handleForgotPassword = async () => {
    if (!email) return Alert.alert("แจ้งเตือน", "ไม่พบข้อมูลอีเมล");

    setLoadingOtp(true); // เปิดตัวหมุนกำลังส่ง OTP
    try {
      const response = await fetch(`${API_URL}/request-otp`, {
        method: "POST", // ยิง API ขอส่งรหัส OTP ไปยังอีเมล
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();

      if (response.ok) {
        Alert.alert("ส่งรหัส OTP สำเร็จ", "ระบบได้ส่งรหัส OTP ไปยังอีเมลของคุณแล้ว", [
          {
            text: "ตกลง",
            onPress: () => navigation.navigate("OTP", { email, isReset: true }) // ไปหน้ากรอก OTP เพื่อรีเซ็ตรหัสผ่าน
          }
        ]);
      } else {
        Alert.alert("เกิดข้อผิดพลาด", result.message || "ไม่สามารถส่ง OTP ได้");
      }
    } catch (error) {
      Alert.alert("Error", "เชื่อมต่อ Server ไม่ได้");
    } finally {
      setLoadingOtp(false); // ปิดตัวหมุนกำลังส่ง OTP
    }
  };

  // ส่วนของ UI
  return (
    <ImageBackground source={require('../../../src/public/pictures/background-welcome.png')} style={styles.background} resizeMode="cover">
      {/* ปุ่มย้อนกลับไปหน้ากรอกอีเมล */}
      <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
        <Feather name="chevron-left" size={24} color="#1A1A1A" />
        <Text style={styles.backText}>Back</Text>
      </Pressable>

      {/* กล่องฟอร์มกรอกรหัสผ่านด้านล่าง */}
      <View style={styles.bottomSheet}>
        <Text style={styles.titleMain}>Welcome Back</Text>
        <Text style={styles.titleSub}>{email}</Text>

        {/* ช่องกรอกรหัสผ่านพร้อมปุ่มเปิด/ปิดการมองเห็น */}
        <View style={styles.inputWrapper}>
          <Text style={styles.floatingLabel}>Password</Text>
          <View style={styles.passwordInputContainer}>
            <TextInput
              style={styles.input}
              placeholder="กรอกรหัสผ่าน"
              placeholderTextColor="#999"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              returnKeyType="done"
              onSubmitEditing={handleLogin}
            />
            <TouchableOpacity style={styles.eyeIconBtn} onPress={() => setShowPassword(!showPassword)}>
              <Feather name={showPassword ? "eye" : "eye-off"} size={20} color="#666" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ปุ่มลืมรหัสผ่าน */}
        <TouchableOpacity
          style={styles.forgotBtn}
          onPress={handleForgotPassword}
          disabled={loadingOtp || loading}
        >
          {loadingOtp ? (
            <ActivityIndicator size="small" color="#5A7584" />
          ) : (
            <Text style={styles.forgotBtnText}>ลืมรหัสผ่าน?</Text>
          )}
        </TouchableOpacity>

        {/* ปุ่มเข้าสู่ระบบ (Login) */}
        <Pressable
          style={({ pressed }) => [styles.signInButton, pressed && styles.signInButtonPressed, loading && styles.signInButtonDisabled]}
          onPress={handleLogin}
          disabled={loading || loadingOtp}
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.signInButtonText}>Login</Text>}
        </Pressable>
      </View>
    </ImageBackground>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  background: { flex: 1, width: '100%', justifyContent: 'flex-end' }, // ภาพพื้นหลังเต็มจอและจัดกล่องฟอร์มชิดล่าง
  backButton: { position: 'absolute', top: 50, left: 20, flexDirection: 'row', alignItems: 'center' }, // ปุ่มย้อนกลับมุมซ้ายบน
  backText: { fontSize: 18, fontWeight: 'bold', marginLeft: 5, color: '#1A1A1A' }, // ตัวอักษรปุ่มย้อนกลับ
  bottomSheet: {
    backgroundColor: '#FFFFFF', // พื้นหลังกล่องฟอร์มสีขาว
    height: '75%', // ความสูง
    borderTopLeftRadius: 40, // มุมโค้งด้านซ้ายบน
    borderTopRightRadius: 40, // มุมโค้งด้านขวาบน
    paddingHorizontal: 30, // ระยะห่างซ้ายขวา
    paddingTop: 50, // ระยะห่างด้านบน
    paddingBottom: 20, // ระยะห่างด้านล่าง
  },
  titleMain: { fontSize: 32, fontWeight: 'bold', color: '#5A7584', textAlign: 'center' }, // หัวข้อหลัก
  titleSub: { fontSize: 16, fontWeight: 'bold', color: '#8EB4D0', textAlign: 'center', marginBottom: 30 }, // หัวข้อรองแสดงอีเมล
  inputWrapper: {
    borderWidth: 1, // ความหนาเส้นขอบช่องกรอก
    borderColor: '#D3D3D3', // สีเส้นขอบ
    borderRadius: 10, // มุมโค้ง
    marginBottom: 8, // ระยะห่างด้านล่าง
    paddingHorizontal: 15, // ระยะห่างซ้ายขวาภายใน
    height: 52, // ความสูงช่องกรอก
    justifyContent: 'center', // จัดเนื้อหากึ่งกลางแนวตั้ง
    backgroundColor: '#FFFFFF',
    position: 'relative', // อ้างอิงตำแหน่งป้ายชื่อลอยด้านบน
  },
  floatingLabel: {
    position: 'absolute', // วางซ้อนบนเส้นขอบด้านบน
    top: -10,
    left: 15,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 5,
    fontSize: 12,
    color: '#5A7584',
    fontWeight: 'bold',
  },
  passwordInputContainer: { flexDirection: 'row', alignItems: 'center', height: '100%' }, // จัดช่องกรอกคู่กับไอคอนรูปตาแนวนอน
  input: { flex: 1, fontSize: 16, color: '#333', height: '100%', paddingVertical: 0 }, // ช่องกรอกข้อความ
  eyeIconBtn: { padding: 4 }, // พื้นที่กดปุ่มแสดง/ซ่อนรหัสผ่าน
  forgotBtn: { alignSelf: 'flex-end', marginBottom: 25, paddingTop: 4 }, // จัดปุ่มลืมรหัสผ่านชิดขวา
  forgotBtnText: { fontSize: 13, color: '#5A7584', fontWeight: 'bold' }, // ตัวอักษรปุ่มลืมรหัสผ่าน
  signInButton: {
    backgroundColor: '#6A899C', // พื้นหลังปุ่ม
    borderRadius: 10, // มุมโค้ง
    height: 52, // ความสูงปุ่ม
    justifyContent: 'center', // จัดข้อความกึ่งกลางแนวตั้ง
    alignItems: 'center', // จัดข้อความกึ่งกลางแนวนอน
  },
  signInButtonPressed: { backgroundColor: '#86A7BD' }, // สีปุ่มขณะถูกกด
  signInButtonDisabled: { opacity: 0.7 }, // ความโปร่งแสงขณะปิดการใช้งานปุ่ม
  signInButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' }, // ตัวอักษรปุ่มสีขาว
});