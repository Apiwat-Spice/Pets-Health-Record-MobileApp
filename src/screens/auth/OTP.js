import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Pressable, Alert, ImageBackground, Platform } from 'react-native';
import { useState, useRef, useEffect } from 'react';
import { Feather } from '@expo/vector-icons';
import { API_URL } from '../../config';

// Component หลักของหน้ายืนยันรหัส OTP 6 หลักที่ส่งไปยังอีเมล
export default function OTP({ navigation, route }) {
  const { email, isReset } = route.params || {}; // รับค่าอีเมลและสถานะการรีเซ็ตรหัสผ่าน

  // State และ Ref เก็บข้อมูลในหน้าจอ
  const [otp, setOtp] = useState(['', '', '', '', '', '']); // เก็บตัวเลข OTP ทั้ง 6 ช่อง
  const [timer, setTimer] = useState(60); // ตัวนับเวลาถอยหลัง 60 วินาทีสำหรับการขอรหัสใหม่
  const inputs = useRef([]); // เก็บ Ref ของช่องกรอก OTP ทั้ง 6 ช่องเพื่อควบคุมการเลื่อนโฟกัส

  // ตัวนับเวลาถอยหลังทุกๆ 1 วินาที
  useEffect(() => {
    let interval = null;
    if (timer > 0) {
      interval = setInterval(() => setTimer(prev => prev - 1), 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval); // ล้าง Timer เมื่อออกจากหน้าจอหรือค่าเปลี่ยน
  }, [timer]);

  // รองรับทั้งการพิมพ์ทีละตัวและการ Copy - Paste 6 หลัก
  const handleChange = (text, index) => {
    const cleaned = text.replace(/[^0-9]/g, ''); // กรองเอาเฉพาะตัวเลข 0-9

    if (!cleaned) {
      // กรณีลบตัวเลขในช่องปัจจุบัน
      const newOtp = [...otp];
      newOtp[index] = '';
      setOtp(newOtp);
      return;
    }

    // กรณีคัดลอกรหัสมาวาง (Paste ความยาวมากกว่า 1 ตัว)
    if (cleaned.length > 1) {
      const pastedDigits = cleaned.slice(0, 6).split('');
      const newOtp = [...otp];

      pastedDigits.forEach((char, i) => {
        if (i < 6) {
          newOtp[i] = char;
        }
      });
      setOtp(newOtp);

      // เลื่อนโฟกัสไปยังช่องสุดท้ายที่วางตัวเลข
      const focusIndex = Math.min(pastedDigits.length - 1, 5);
      inputs.current[focusIndex]?.focus();
    } else {
      // พิมพ์ทีละตัวตามปกติ
      const newOtp = [...otp];
      newOtp[index] = cleaned;
      setOtp(newOtp);

      // เลื่อนโฟกัสไปยังช่องถัดไปอัตโนมัติ
      if (cleaned && index < 5) {
        inputs.current[index + 1]?.focus();
      }
    }
  };

  // จัดการปุ่ม Backspace บนคีย์บอร์ดเพื่อย้อนโฟกัสกลับไปยังช่องก่อนหน้า
  const handleKeyPress = ({ nativeEvent }, index) => {
    if (nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  // ฟังก์ชันตรวจสอบความถูกต้องของรหัส OTP กับเซิร์ฟเวอร์
  const handleVerify = async () => {
    const otpCode = otp.join(''); // รวมตัวเลขทั้ง 6 ช่องเป็นข้อความเดียว
    if (otpCode.length !== 6) {
      return Alert.alert("แจ้งเตือน", "กรุณากรอก OTP ให้ครบ 6 หลัก");
    }

    try {
      const response = await fetch(`${API_URL}/verify-otp`, {
        method: "POST", // ยิง API ยืนยันรหัส OTP
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, otp: otpCode }),
      });

      const result = await response.json();

      if (response.ok) {
        // หากยืนยันสำเร็จ ให้นำทางไปยังหน้าตั้งรหัสผ่านใหม่
        navigation.navigate("CreatePassword", { email, isReset });
      } else {
        Alert.alert("ไม่สำเร็จ", result.message || "รหัส OTP ไม่ถูกต้อง");
      }
    } catch (error) {
      Alert.alert("Error", "ไม่สามารถเชื่อมต่อ Server ได้");
    }
  };

  // ฟังก์ชันขอส่งรหัส OTP ใหม่เมื่อครบกำหนดเวลา 60 วินาที
  const handleResendOTP = async () => {
    if (timer > 0) return; // ป้องกันการกดซ้ำก่อนหมดเวลา

    try {
      const response = await fetch(`${API_URL}/request-otp`, {
        method: "POST", // ยิง API ขอส่งรหัส OTP ใหม่
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email }),
      });

      if (response.ok) {
        setTimer(60); // รีเซ็ตเวลานับถอยหลังใหม่เป็น 60 วินาที
        setOtp(['', '', '', '', '', '']); // ล้างช่องกรอกเดิมทั้งหมด
        inputs.current[0]?.focus(); // โฟกัสกลับไปช่องแรก
        Alert.alert("สำเร็จ", "ส่งรหัส OTP ใหม่ไปยังอีเมลของคุณแล้ว");
      } else {
        const result = await response.json();
        Alert.alert("เกิดข้อผิดพลาด", result.message);
      }
    } catch (error) {
      Alert.alert("Error", "ไม่สามารถเชื่อมต่อ Server ได้");
    }
  };

  // ส่วนของ UI
  return (
    <ImageBackground source={require('../../../src/public/pictures/background-welcome.png')} style={styles.background} resizeMode="cover">
      {/* ปุ่มย้อนกลับ */}
      <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
        <Feather name="chevron-left" size={24} color="#1A1A1A" />
        <Text style={styles.backText}>Back</Text>
      </Pressable>

      {/* กล่องกรอกรหัส OTP ด้านล่าง */}
      <View style={styles.bottomSheet}>
        <Text style={styles.titleMain}>Verify OTP</Text>
        <Text style={styles.emailText}>{email}</Text>
        <Text style={styles.subtitle}>Enter the 6-digit OTP sent to your email</Text>

        {/* แถวช่องกรอกรหัส OTP 6 ช่อง */}
        <View style={styles.otpContainer}>
          {otp.map((digit, index) => (
            <TextInput
              key={index}
              ref={ref => inputs.current[index] = ref}
              style={[styles.otpBox, digit ? styles.otpBoxActive : null]}
              value={digit}
              onChangeText={text => handleChange(text, index)}
              onKeyPress={e => handleKeyPress(e, index)}
              keyboardType={Platform.OS === 'ios' ? 'number-pad' : 'numeric'}
              selectTextOnFocus
              returnKeyType="done"
              onSubmitEditing={handleVerify}
            />
          ))}
        </View>

        {/* ปุ่มยืนยัน OTP */}
        <TouchableOpacity
          style={styles.verifyButton}
          onPress={handleVerify}
          activeOpacity={0.85}
        >
          <Text style={styles.verifyButtonText}>Verify OTP</Text>
        </TouchableOpacity>

        {/* ปุ่มและตัวนับเวลาขอส่งรหัส OTP ใหม่ */}
        <TouchableOpacity onPress={handleResendOTP} disabled={timer > 0}>
          <Text style={[styles.resendText, timer > 0 && { color: '#999' }]}>
            Resend OTP in <Text style={{ fontWeight: 'bold', color: timer > 0 ? '#5A7584' : '#6A899C' }}>{timer > 0 ? `00:${timer.toString().padStart(2, '0')}` : 'Now'}</Text>
          </Text>
        </TouchableOpacity>
      </View>
      <StatusBar style="dark" />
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
    paddingTop: 45, // ระยะห่างด้านบน
    alignItems: 'center', // จัดเนื้อหากึ่งกลางแนวนอน
  },
  titleMain: { fontSize: 32, fontWeight: 'bold', color: '#5A7584', marginBottom: 6 }, // หัวข้อหลัก
  emailText: { fontSize: 16, fontWeight: 'bold', color: '#8EB4D0', marginBottom: 6 }, // อีเมลที่รับรหัส OTP
  subtitle: { fontSize: 14, color: '#6A899C', marginBottom: 35, textAlign: 'center' }, // คำอธิบายการกรอก OTP
  otpContainer: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginBottom: 35 }, // แถวจัดเรียงช่องกรอก OTP ทั้ง 6 ช่อง
  otpBox: {
    width: 45, // ความกว้างช่องกรอกแต่ละหลัก
    height: 52, // ความสูงช่องกรอกแต่ละหลัก
    borderWidth: 1, // ความหนาเส้นขอบปกติ
    borderColor: '#D3D3D3', // สีเส้นขอบปกติ
    borderRadius: 10, // มุมโค้ง
    textAlign: 'center', // จัดตัวเลขกึ่งกลางแนวนอน
    fontSize: 22, // ขนาดตัวเลข
    fontWeight: 'bold',
    color: '#333',
    backgroundColor: '#FFFFFF',
    paddingVertical: 0,
  },
  otpBoxActive: { borderColor: '#8EB4D0', borderWidth: 2, backgroundColor: '#FFFFFF' }, // สีขอบเข้มขึ้นเมื่อช่องนั้นมีตัวเลขแล้ว
  verifyButton: {
    width: '100%', // ความกว้างเต็มพื้นที่
    backgroundColor: '#6A899C', // พื้นหลังปุ่มสีฟ้าอมเทา
    borderRadius: 10, // มุมโค้ง
    height: 52, // ความสูงปุ่ม
    justifyContent: 'center', // จัดข้อความกึ่งกลางแนวตั้ง
    alignItems: 'center', // จัดข้อความกึ่งกลางแนวนอน
    marginBottom: 25, // ระยะห่างด้านล่าง
  },
  verifyButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' }, // ตัวอักษรปุ่มสีขาว
  resendText: { color: '#8EB4D0', fontSize: 15 }, // ข้อความขอส่งรหัสใหม่
});