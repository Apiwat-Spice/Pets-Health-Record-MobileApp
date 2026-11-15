import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Pressable, Alert, ImageBackground } from 'react-native';
import { useState, useRef, useEffect } from 'react';
import { Feather } from '@expo/vector-icons';
import { API_URL } from '../../config';

// Component หลักของหน้ายืนยันรหัส OTP
export default function ChangePasswordOTP({ navigation, route }) {
  // State และ Ref เก็บข้อมูลในหน้าจอ
  const { email } = route.params || {}; // รับอีเมลที่ส่งมาจากหน้าก่อนหน้า
  const [otp, setOtp] = useState(['', '', '', '', '', '']); // เก็บตัวเลข OTP ทั้ง 6 ช่อง
  const [timer, setTimer] = useState(60); // ตัวนับเวลาถอยหลัง 60 วินาที
  const inputs = useRef([]); // เก็บ Reference ของช่องกรอกทั้ง 6 ช่องเพื่อสั่งเลื่อน Focus

  // ตัวจับเวลานับถอยหลังทุกๆ 1 วินาที
  useEffect(() => {
    let interval = null;
    if (timer > 0) interval = setInterval(() => setTimer(prev => prev - 1), 1000); // ลดเวลาลงทีละ 1 วินาที
    else clearInterval(interval); // หยุดจับเวลาเมื่อครบ 0
    return () => clearInterval(interval); // ล้างตัวจับเวลาเมื่อออกจากหน้านี้
  }, [timer]);

  // ฟังก์ชันจัดการเมื่อพิมพ์ตัวเลขลงในช่อง OTP
  const handleChange = (text, index) => {
    const newOtp = [...otp]; // คัดลอกอาเรย์ OTP เดิม
    newOtp[index] = text; // ใส่ตัวเลขลงในช่องปัจจุบัน
    setOtp(newOtp); // อัปเดต State
    if (text && index < 5) inputs.current[index + 1].focus(); // เลื่อน Focus ไปช่องถัดไปอัตโนมัติ
  };

  // ฟังก์ชันจัดการเมื่อกดปุ่มลบ (Backspace)
  const handleKeyPress = ({ nativeEvent }, index) => {
    if (nativeEvent.key === 'Backspace' && !otp[index] && index > 0) inputs.current[index - 1].focus(); // ย้อนกลับไปช่องก่อนหน้าถ้าช่องปัจจุบันว่าง
  };

  // ฟังก์ชันตรวจสอบรหัส OTP กับเซิร์ฟเวอร์
  const handleVerify = async () => {
    const otpCode = otp.join(''); // รวมตัวเลขทั้ง 6 ช่องเป็นข้อความเดียว
    if (otpCode.length !== 6) return Alert.alert("แจ้งเตือน", "กรุณากรอก OTP ให้ครบ"); // เช็คว่ากรอกครบ 6 หลักหรือยัง

    try {
      const response = await fetch(`${API_URL}/verify-otp`, { // ยิง API ตรวจสอบรหัส OTP
        method: "POST", headers: { "Content-Type": "application/json" }, // ส่งแบบ POST พร้อมระบุ JSON
        body: JSON.stringify({ email, otp: otpCode }), // แนบอีเมลและรหัส OTP
      });
      if (response.ok) {
        // ถ้า OTP ถูก ต้องไปหน้า ChangePassword
        navigation.navigate("ChangePassword", { email });
      } else {
        Alert.alert("ไม่สำเร็จ", "รหัส OTP ไม่ถูกต้อง"); // แจ้งเตือนถ้ารหัสไม่ถูกต้อง
      }
    } catch (error) {
      Alert.alert("Error", "ไม่สามารถเชื่อมต่อ Server ได้"); // แจ้งเตือนกรณีเชื่อมต่อไม่ได้
    }
  };

  // ส่วนของ UI
  return (
    <ImageBackground source={require('../../../src/public/pictures/background-welcome.png')} style={styles.background} resizeMode="cover">
      {/* ปุ่มย้อนกลับมุมซ้ายบน */}
      <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
        <Feather name="chevron-left" size={24} color="black" />
        <Text style={styles.backText}>Back</Text>
      </Pressable>

      {/* กล่องกรอกรหัส OTP ด้านล่าง */}
      <View style={styles.bottomSheet}>
        <Text style={styles.titleMain}>ยืนยัน OTP</Text>
        <Text style={styles.subtitle}>กรอกรหัส 6 หลักที่ส่งไปยังอีเมลของคุณ</Text>

        {/* ช่องกรอกรหัส OTP 6 หลัก */}
        <View style={styles.otpContainer}>
          {otp.map((digit, index) => (
            <TextInput
              key={index}
              ref={ref => inputs.current[index] = ref}
              style={[styles.otpBox, digit && styles.otpBoxActive]}
              value={digit}
              onChangeText={text => handleChange(text, index)}
              onKeyPress={e => handleKeyPress(e, index)}
              keyboardType="number-pad"
              maxLength={1}
              selectTextOnFocus
            />
          ))}
        </View>

        {/* ปุ่มยืนยันรหัส OTP */}
        <TouchableOpacity style={styles.verifyButton} onPress={handleVerify}>
          <Text style={styles.verifyButtonText}>ยืนยันรหัส OTP</Text>
        </TouchableOpacity>
      </View>
    </ImageBackground>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  background: { flex: 1, width: '100%', justifyContent: 'flex-end' }, // ภาพพื้นหลังจัดชิดล่าง
  backButton: { position: 'absolute', top: 50, left: 20, flexDirection: 'row', alignItems: 'center' }, // ตำแหน่งปุ่มย้อนกลับ
  backText: { fontSize: 18, fontWeight: 'bold', marginLeft: 5 }, // ตัวอักษร Back
  bottomSheet: { backgroundColor: '#FFFFFF', height: '80%', borderTopLeftRadius: 40, borderTopRightRadius: 40, paddingHorizontal: 25, paddingTop: 50, alignItems: 'center' }, // กล่องสีขาวด้านล่าง
  titleMain: { fontSize: 24, fontWeight: 'bold', color: '#8EB4D0', marginBottom: 10 }, // หัวข้อหลัก
  subtitle: { fontSize: 14, color: '#8EB4D0', marginBottom: 35 }, // คำอธิบายรอง
  otpContainer: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginBottom: 35 }, // แถวจัดเรียงช่องกรอก 6 ช่อง
  otpBox: { width: 45, height: 55, borderWidth: 1.5, borderColor: '#E0E0E0', borderRadius: 10, textAlign: 'center', fontSize: 24, fontWeight: 'bold', color: '#333', backgroundColor: '#FAFAFA' }, // สไตล์ช่องกรอกแต่ละช่อง
  otpBoxActive: { borderColor: '#8EB4D0', backgroundColor: '#FFFFFF' }, // สีขอบช่องเมื่อมีตัวเลข
  verifyButton: { width: '100%', backgroundColor: '#9FBBD0', borderRadius: 12, paddingVertical: 16, alignItems: 'center' }, // ปุ่มยืนยัน
  verifyButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' } // ตัวอักษรบนปุ่มยืนยัน
});