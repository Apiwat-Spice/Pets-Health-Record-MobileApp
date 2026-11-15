import { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ImageBackground, Pressable, TextInput, Alert, ActivityIndicator } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { API_URL } from '../../config';

// Component หลักของหน้ากรอกอีเมลเพื่อตรวจสอบสถานะบัญชีผู้ใช้ก่อนเข้าสู่ระบบ
export default function Login({ navigation, route }) { // รับ route ใน props เพื่อรองรับการส่งค่าอีเมลกลับมา
  const [email, setEmail] = useState(route.params?.email || ''); // เก็บอีเมลที่ผู้ใช้กรอก
  const [loading, setLoading] = useState(false); // สถานะกำลังตรวจสอบอีเมลกับเซิร์ฟเวอร์

  // คอยอัปเดตช่องอีเมลทันทีที่มีการส่ง email กลับมาจากหน้าอื่น
  useEffect(() => {
    if (route.params?.email) {
      setEmail(route.params.email);
    }
  }, [route.params?.email]);

  // ฟังก์ชันตรวจสอบอีเมลและนำทางไปยังหน้ากรอกรหัสผ่านหรือหน้ายืนยัน OTP
  const handleNext = async () => {
    if (!email) return Alert.alert("แจ้งเตือน", "กรุณากรอกอีเมล");
    setLoading(true); // เปิดตัวหมุนกำลังตรวจสอบ
    try {
      const response = await fetch(`${API_URL}/check-email`, {
        method: "POST", // ยิง API ตรวจสอบสถานะอีเมลในระบบ
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const result = await response.json();

      if (!response.ok) return Alert.alert("เกิดข้อผิดพลาด", result.message);

      if (result.hasPassword) {
        // หากบัญชีนี้ตั้งรหัสผ่านไว้แล้ว ให้ไปหน้ากรอกรหัสผ่าน
        navigation.navigate("LoginPassword", { email });
      } else {
        // หากยังไม่เคยตั้งรหัสผ่าน ให้ส่งรหัส OTP ไปทางอีเมลและไปหน้ายืนยัน OTP
        await fetch(`${API_URL}/request-otp`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        navigation.navigate("OTP", { email });
      }
    } catch (error) {
      Alert.alert("Error", "ไม่สามารถเชื่อมต่อ Server ได้");
    } finally {
      setLoading(false); // ปิดตัวหมุนกำลังตรวจสอบ
    }
  };

  // ส่วนของ UI
  return (
    <ImageBackground source={require('../../../src/public/pictures/background-welcome.png')} style={styles.background} resizeMode="cover">
      {/* ปุ่มย้อนกลับไปหน้า Welcome */}
      <Pressable style={styles.backButton} onPress={() => navigation.navigate('Welcome')}>
        <Feather name="chevron-left" size={24} color="#1A1A1A" />
        <Text style={styles.backText}>Back</Text>
      </Pressable>

      {/* กล่องฟอร์มกรอกอีเมลด้านล่าง */}
      <View style={styles.bottomSheet}>
        <Text style={styles.titleMain}>Login</Text>
        <Text style={styles.titleSub}>Enter your email to continue</Text>

        {/* ช่องกรอกอีเมล */}
        <View style={styles.inputWrapper}>
          <Text style={styles.floatingLabel}>Email</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter Email"
            placeholderTextColor="#999"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            returnKeyType="done"
            onSubmitEditing={handleNext}
          />
        </View>

        {/* ปุ่มดำเนินการต่อ (Next) */}
        <Pressable
          style={({ pressed }) => [styles.signInButton, pressed && styles.signInButtonPressed, loading && styles.signInButtonDisabled]}
          onPress={handleNext}
          disabled={loading}
        >
          {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.signInButtonText}>Next</Text>}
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
  titleSub: { fontSize: 16, fontWeight: 'bold', color: '#8EB4D0', textAlign: 'center', marginBottom: 40 }, // คำอธิบายรอง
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
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 5,
    fontSize: 12,
    color: '#5A7584',
    fontWeight: 'bold',
  },
  input: { fontSize: 16, color: '#333', height: '100%', paddingVertical: 0 }, // ช่องกรอกข้อความ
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