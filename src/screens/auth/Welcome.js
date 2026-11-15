import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, ImageBackground, Image, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Component หลักของหน้าต้อนรับเริ่มต้นของแอปพลิเคชัน
export default function Welcome({ navigation }) {
  // ส่วนของ UI
  return (
    <ImageBackground source={require('../../../src/public/pictures/background-welcome-new.png')} style={styles.background} resizeMode="cover">
      <SafeAreaView style={styles.container}>
        {/* ส่วนแสดงโลโก้ ชื่อแอปพลิเคชัน และสโลแกน */}
        <View style={styles.contentContainer}>
          <View style={styles.logoContainer}>
            <Image source={require('../../../src/public/pictures/Logo.png')} style={styles.logo} resizeMode="contain" />
          </View>
          <Text style={styles.titleWelcome}>Welcome to</Text>
          <Text style={styles.titleApp}>Digital Pet Health Record</Text>
          <Text style={styles.slogan}>“Take better care of your pet with everything{'\n'}you need in one place.”</Text>
        </View>

        {/* ส่วนปุ่มกดเข้าสู่หน้า Login */}
        <View style={styles.buttonContainer}>
          <Pressable style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]} onPress={() => navigation.navigate("Login")}>
            <Text style={styles.buttonTextWhite}>Login</Text>
          </Pressable>
        </View>
      </SafeAreaView>
      <StatusBar style="dark" />
    </ImageBackground>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  background: { flex: 1, width: '100%' }, // ภาพพื้นหลังเต็มหน้าจอ
  container: { flex: 1, justifyContent: 'space-between' }, // จัดเนื้อหาบนและปุ่มล่างแยกออกจากกัน
  contentContainer: {
    flex: 1,
    alignItems: 'center', // จัดเนื้อหากึ่งกลางแนวนอน
    justifyContent: 'center', // จัดเนื้อหากึ่งกลางแนวตั้ง
    paddingHorizontal: 20,
    marginTop: 40,
  },
  logoContainer: {
    backgroundColor: '#FFFFFF', // กรอบพื้นหลังโลโก้สีขาว
    width: 200, // ความกว้างกรอบโลโก้
    height: 200, // ความสูงกรอบโลโก้
    borderRadius: 45, // มุมโค้งมน
    justifyContent: 'center', // จัดรูปโลโก้กึ่งกลางแนวตั้ง
    alignItems: 'center', // จัดรูปโลโก้กึ่งกลางแนวนอน
    marginBottom: 40, // ระยะห่างด้านล่าง
    elevation: 5, // เงาบน Android
  },
  logo: { width: 160, height: 140 }, // ขนาดรูปภาพโลโก้
  titleWelcome: { fontSize: 42, fontWeight: '900', color: '#5A7584', marginBottom: 10 }, // ข้อความต้อนรับขนาดใหญ่
  titleApp: { fontSize: 22, fontWeight: 'bold', color: '#5A7584', marginBottom: 20 }, // ชื่อแอปพลิเคชัน
  slogan: { fontSize: 14, fontStyle: 'italic', fontWeight: 'bold', textAlign: 'center', color: '#1A1A1A', lineHeight: 22 }, // ข้อความสโลแกน
  buttonContainer: { paddingHorizontal: 24, paddingBottom: 40 }, // กล่องครอบปุ่มเข้าสู่ระบบด้านล่าง
  button: {
    width: '100%', // ความกว้างเต็มพื้นที่
    height: 60, // ความสูงปุ่ม
    borderRadius: 12, // มุมโค้ง
    backgroundColor: '#6A899C', // สีพื้นหลังปุ่ม
    justifyContent: 'center', // จัดข้อความกึ่งกลางแนวตั้ง
    alignItems: 'center', // จัดข้อความกึ่งกลางแนวนอน
    elevation: 3, // เงาบน Android
  },
  buttonPressed: { opacity: 0.8 }, // ความโปร่งแสงขณะปุ่มถูกกด
  buttonTextWhite: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF' }, // ตัวอักษรปุ่มสีขาว
});