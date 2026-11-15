import React, { useState, useRef } from 'react';
import { StyleSheet, Text, View, ImageBackground, Pressable, TextInput, Alert, ActivityIndicator, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as SecureStore from "expo-secure-store";
import { API_URL } from '../../config';

// Component หลักของหน้าตั้งรหัสผ่านใหม่ (รองรับทั้งการตั้งครั้งแรกและการรีเซ็ตรหัสผ่าน)
export default function CreatePassword({ navigation, route, onLoginSuccess }) {
  const { email, isReset } = route.params || {}; // รับค่าอีเมลและสถานะการรีเซ็ตรหัสผ่านจากหน้าก่อนหน้า

  // State และ Ref เก็บข้อมูลในหน้าจอ
  const [password, setPassword] = useState(''); // เก็บรหัสผ่านใหม่
  const [confirmPassword, setConfirmPassword] = useState(''); // เก็บรหัสผ่านยืนยัน
  const [showPassword, setShowPassword] = useState(false); // สถานะเปิด/ปิดการแสดงรหัสผ่านช่องแรก
  const [showConfirmPassword, setShowConfirmPassword] = useState(false); // สถานะเปิด/ปิดการแสดงรหัสผ่านช่องยืนยัน
  const [loading, setLoading] = useState(false); // สถานะกำลังส่งข้อมูลไปยังเซิร์ฟเวอร์

  const confirmPasswordInputRef = useRef(null); // อ้างอิงช่องกรอกยืนยันรหัสผ่านเพื่อเลื่อนโฟกัสอัตโนมัติ

  // ฟังก์ชันตรวจสอบความถูกต้องและบันทึกรหัสผ่านใหม่
  const handleCreatePassword = async () => {
    if (password.length < 6) return Alert.alert("แจ้งเตือน", "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
    if (password !== confirmPassword) return Alert.alert("แจ้งเตือน", "รหัสผ่านไม่ตรงกัน");

    setLoading(true); // เปิดตัวหมุนกำลังบันทึก
    try {
      // เลือก Endpoint ตามวัตถุประสงค์ (เปลี่ยนรหัสผ่าน หรือ สร้างรหัสผ่านใหม่)
      let endpoint = isReset ? `${API_URL}/change-password` : `${API_URL}/create-password`;

      let response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      let result = await response.json();

      // กรณีบัญชีเคยตั้งรหัสผ่านไว้แล้ว ให้สลับไปเรียก Endpoint เปลี่ยนรหัสผ่านแทน
      if (!response.ok && !isReset && result.message?.includes("ตั้งรหัสผ่านไปแล้ว")) {
        response = await fetch(`${API_URL}/change-password`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        result = await response.json();
      }

      if (response.ok) {
        if (result.token) {
          // หากเซิร์ฟเวอร์ส่ง Token กลับมา ให้บันทึกข้อมูลลงเครื่องและเข้าสู่ระบบทันที
          await SecureStore.setItemAsync("token", result.token);
          await SecureStore.setItemAsync("user", JSON.stringify(result.user));
          if (result.profile) await SecureStore.setItemAsync("pet_owners", JSON.stringify(result.profile));
          if (onLoginSuccess) onLoginSuccess();
        } else {
          // หากไม่มี Token (กรณีรีเซ็ตรหัสผ่าน) ให้แจ้งเตือนและพาไปหน้าเข้าสู่ระบบ
          Alert.alert("สำเร็จ", "ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่", [
            {
              text: "ตกลง",
              onPress: () => navigation.navigate("Login", { email })
            }
          ]);
        }
      } else {
        Alert.alert("เกิดข้อผิดพลาด", result.message || "ไม่สามารถตั้งรหัสผ่านได้");
      }
    } catch (error) {
      Alert.alert("Error", "เชื่อมต่อ Server ไม่ได้");
    } finally {
      setLoading(false); // ปิดตัวหมุนกำลังบันทึก
    }
  };

  // ส่วนของ UI
  return (
    <ImageBackground source={require('../../../src/public/pictures/background-welcome.png')} style={styles.background} resizeMode="cover">
      <View style={styles.bottomSheet}>
        {/* หัวข้อหลักและอีเมลที่กำลังตั้งรหัสผ่าน */}
        <Text style={styles.titleMain}>{isReset ? "New Password" : "Create Password"}</Text>
        <Text style={styles.titleSub}>ตั้งรหัสผ่านสำหรับ {email}</Text>

        {/* ช่องกรอกรหัสผ่านใหม่ */}
        <View style={styles.inputWrapper}>
          <Text style={styles.floatingLabel}>New Password</Text>
          <View style={styles.passwordInputContainer}>
            <TextInput
              style={styles.input}
              placeholder="รหัสผ่านอย่างน้อย 6 ตัว"
              placeholderTextColor="#999"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
              returnKeyType="next"
              onSubmitEditing={() => confirmPasswordInputRef.current?.focus()}
            />
            <TouchableOpacity style={styles.eyeIconBtn} onPress={() => setShowPassword(!showPassword)}>
              <Feather name={showPassword ? "eye" : "eye-off"} size={20} color="#666" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ช่องกรอกยืนยันรหัสผ่าน */}
        <View style={styles.inputWrapper}>
          <Text style={styles.floatingLabel}>Confirm Password</Text>
          <View style={styles.passwordInputContainer}>
            <TextInput
              ref={confirmPasswordInputRef}
              style={styles.input}
              placeholder="ยืนยันรหัสผ่าน"
              placeholderTextColor="#999"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showConfirmPassword}
              returnKeyType="done"
              onSubmitEditing={handleCreatePassword}
            />
            <TouchableOpacity style={styles.eyeIconBtn} onPress={() => setShowConfirmPassword(!showConfirmPassword)}>
              <Feather name={showConfirmPassword ? "eye" : "eye-off"} size={20} color="#666" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ปุ่มยืนยันการตั้งรหัสผ่าน */}
        <Pressable
          style={({ pressed }) => [styles.signInButton, pressed && styles.signInButtonPressed, loading && styles.signInButtonDisabled]}
          onPress={handleCreatePassword}
          disabled={loading}
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.signInButtonText}>ตั้งรหัสและเข้าสู่ระบบ</Text>}
        </Pressable>
      </View>
    </ImageBackground>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  background: { flex: 1, width: '100%', justifyContent: 'flex-end' }, // ภาพพื้นหลังเต็มจอและจัดกล่องฟอร์มชิดล่าง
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
    marginBottom: 20, // ระยะห่างด้านล่าง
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
    backgroundColor: '#FFFFFF', // พื้นหลัง
    paddingHorizontal: 5,
    fontSize: 12,
    color: '#5A7584',
    fontWeight: 'bold',
  },
  passwordInputContainer: { flexDirection: 'row', alignItems: 'center', height: '100%' }, // จัดช่องกรอกคู่กับไอคอนรูปตาแนวนอน
  input: { flex: 1, fontSize: 16, color: '#333', height: '100%', paddingVertical: 0 }, // ช่องกรอกข้อความ
  eyeIconBtn: { padding: 4 }, // พื้นที่กดปุ่มแสดง/ซ่อนรหัสผ่าน
  signInButton: {
    backgroundColor: '#6A899C', // พื้นหลังปุ่ม
    borderRadius: 10, // มุมโค้ง
    height: 52, // ความสูงปุ่ม
    justifyContent: 'center', // จัดข้อความกึ่งกลางแนวตั้ง
    alignItems: 'center', // จัดข้อความกึ่งกลางแนวนอน
    marginTop: 15, // ระยะห่างด้านบน
  },
  signInButtonPressed: { backgroundColor: '#86A7BD' }, // สีปุ่มขณะถูกกด
  signInButtonDisabled: { opacity: 0.7 }, // ความโปร่งแสงขณะปิดการใช้งานปุ่ม
  signInButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' }, // ตัวอักษรปุ่มสีขาว
});