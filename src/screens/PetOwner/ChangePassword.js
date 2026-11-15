import { useState } from 'react';
import { StyleSheet, Text, View, ImageBackground, Pressable, TextInput, Alert, ActivityIndicator } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { API_URL } from '../../config';

// Component หลักของหน้าตั้งรหัสผ่านใหม่
export default function ChangePassword({ navigation, route }) {
  // State เก็บข้อมูลในหน้าจอ
  const { email } = route.params || {}; // รับอีเมลผู้ใช้ที่ส่งมาจากหน้ายืนยัน OTP
  const [password, setPassword] = useState(''); // เก็บรหัสผ่านใหม่
  const [confirmPassword, setConfirmPassword] = useState(''); // เก็บยืนยันรหัสผ่านใหม่
  const [loading, setLoading] = useState(false); // สถานะกำลังอัปเดตรหัสผ่าน

  // ฟังก์ชันตรวจสอบและส่งข้อมูลเปลี่ยนรหัสผ่านไปยังเซิร์ฟเวอร์
  const handleChangePassword = async () => {
    if (password.length < 6) return Alert.alert("แจ้งเตือน", "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร"); // เช็คความยาวรหัสผ่านขั้นต่ำ
    if (password !== confirmPassword) return Alert.alert("แจ้งเตือน", "รหัสผ่านไม่ตรงกัน"); // เช็คว่ารหัสผ่านทั้งสองช่องตรงกันไหม

    setLoading(true); // เปิดตัวหมุนกำลังโหลด
    try {
      const response = await fetch(`${API_URL}/change-password`, { // ยิง API เปลี่ยนรหัสผ่าน
        method: "POST", headers: { "Content-Type": "application/json" }, // ส่งแบบ POST พร้อมระบุ JSON
        body: JSON.stringify({ email, password }), // แนบอีเมลและรหัสผ่านใหม่
      });
      const result = await response.json(); // อ่านผลลัพธ์จากเซิร์ฟเวอร์

      if (response.ok) { // ถ้าเปลี่ยนรหัสผ่านสำเร็จ
        Alert.alert("สำเร็จ", "ระบบได้ทำการเปลี่ยนรหัสผ่านของคุณเรียบร้อยแล้ว", [
          { text: "ตกลง", onPress: () => navigation.popToTop() } // กลับไปยังหน้าแรกสุดของ Stack
        ]);
      } else {
        Alert.alert("เกิดข้อผิดพลาด", result.message); // แจ้งเตือนเมื่อเปลี่ยนรหัสผ่านไม่สำเร็จ
      }
    } catch (error) {
      Alert.alert("Error", "เชื่อมต่อ Server ไม่ได้"); // แจ้งเตือนกรณีเชื่อมต่อเซิร์ฟเวอร์ไม่ได้
    } finally {
      setLoading(false); // ปิดตัวหมุนกำลังโหลด
    }
  };

  // ส่วนของ UI
  return (
    <ImageBackground source={require('../../../src/public/pictures/background-welcome.png')} style={styles.background} resizeMode="cover">
      {/* ปุ่มย้อนกลับมุมซ้ายบน */}
      <Pressable style={styles.backButton} onPress={() => navigation.goBack()}><Feather name="chevron-left" size={24} color="black" /><Text style={styles.backText}>Back</Text></Pressable>

      {/* กล่องฟอร์มตั้งรหัสผ่านใหม่ด้านล่าง */}
      <View style={styles.bottomSheet}>
        <Text style={styles.titleMain}>New Password</Text>
        <Text style={styles.titleSub}>ตั้งรหัสผ่านใหม่สำหรับ {email}</Text>

        {/* ช่องกรอกรหัสผ่านใหม่ */}
        <View style={styles.inputWrapper}>
          <Text style={styles.floatingLabel}>New Password</Text>
          <TextInput style={styles.input} placeholder="รหัสผ่านอย่างน้อย 6 ตัว" value={password} onChangeText={setPassword} secureTextEntry />
        </View>

        {/* ช่องยืนยันรหัสผ่านใหม่ */}
        <View style={styles.inputWrapper}>
          <Text style={styles.floatingLabel}>Confirm Password</Text>
          <TextInput style={styles.input} placeholder="ยืนยันรหัสผ่านใหม่" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry />
        </View>

        {/* ปุ่มกดอัปเดตรหัสผ่าน */}
        <Pressable style={({ pressed }) => [styles.signInButton, pressed && styles.signInButtonPressed, loading && styles.signInButtonDisabled]} onPress={handleChangePassword} disabled={loading}>
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.signInButtonText}>อัปเดตรหัสผ่าน</Text>}
        </Pressable>
      </View>
    </ImageBackground>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  background: { flex: 1, width: '100%', justifyContent: 'flex-end' }, // ภาพพื้นหลังจัดชิดด้านล่าง
  backButton: { position: 'absolute', top: 50, left: 20, flexDirection: 'row', alignItems: 'center' }, // ตำแหน่งปุ่มย้อนกลับ
  backText: { fontSize: 18, fontWeight: 'bold', marginLeft: 5 }, // ตัวอักษร Back
  bottomSheet: { backgroundColor: '#FFFFFF', height: '75%', borderTopLeftRadius: 40, borderTopRightRadius: 40, paddingHorizontal: 30, paddingTop: 50, paddingBottom: 20 }, // กล่องสีขาวมุมโค้งด้านบน
  titleMain: { fontSize: 32, fontWeight: 'bold', color: '#8EB4D0', textAlign: 'center' }, // หัวข้อหลัก
  titleSub: { fontSize: 16, fontWeight: 'bold', color: '#8EB4D0', textAlign: 'center', marginBottom: 40 }, // หัวข้อรองแสดงอีเมล
  inputWrapper: { borderWidth: 1, borderColor: '#D3D3D3', borderRadius: 10, marginBottom: 20, paddingHorizontal: 15, paddingVertical: 10, position: 'relative' }, // กรอบช่องกรอกรหัสผ่าน
  floatingLabel: { position: 'absolute', top: -10, left: 15, backgroundColor: '#FFFFFF', paddingHorizontal: 5, fontSize: 12, color: '#666', fontWeight: 'bold' }, // ป้ายชื่อลอยบนเส้นขอบ
  input: { fontSize: 16, color: '#333' }, // ช่องพิมพ์ข้อความ
  signInButton: { backgroundColor: '#9FBBD0', borderRadius: 10, paddingVertical: 15, alignItems: 'center', marginTop: 15 }, // ปุ่มยืนยันปกติ
  signInButtonPressed: { backgroundColor: '#86A7BD' }, // สีปุ่มตอนกำลังกดค้าง
  signInButtonDisabled: { opacity: 0.7 }, // ความจางตอนปิดใช้งานปุ่ม
  signInButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' }, // ตัวอักษรบนปุ่ม
});