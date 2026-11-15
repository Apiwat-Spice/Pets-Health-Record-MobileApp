import React, { useState, useCallback } from 'react';
import { StatusBar } from "expo-status-bar";
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Image, Alert, RefreshControl, ActivityIndicator } from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as SecureStore from "expo-secure-store";
import { useFocusEffect } from '@react-navigation/native';
import { API_URL } from '../../config';

// Component หลักของหน้าโปรไฟล์และการตั้งค่าบัญชีของเจ้าของสัตว์เลี้ยง
export default function Profile({ navigation, setIsLoggedIn }) {
  // State เก็บข้อมูลบัญชีผู้ใช้ โปรไฟล์ และสถานะการโหลดหน้าจอ
  const [userData, setUserData] = useState(null); // เก็บข้อมูลบัญชีผู้ใช้ (เช่น อีเมล)
  const [profileData, setProfileData] = useState(null); // เก็บข้อมูลโปรไฟล์เจ้าของสัตว์เลี้ยง
  const [refreshing, setRefreshing] = useState(false); // สถานะดึงหน้าจอลงเพื่อรีเฟรช
  const [loading, setLoading] = useState(true); // สถานะกำลังโหลดข้อมูลครั้งแรก

  // ดึงข้อมูลโปรไฟล์สดจาก Backend Database
  const fetchLatestProfile = async () => {
    try {
      const userStr = await SecureStore.getItemAsync("user"); // อ่านข้อมูลบัญชีผู้ใช้จากเครื่อง
      const profileStr = await SecureStore.getItemAsync("pet_owners"); // อ่านข้อมูลโปรไฟล์ที่บันทึกไว้ในเครื่อง

      if (userStr) setUserData(JSON.parse(userStr)); // ตั้งค่าข้อมูลบัญชีผู้ใช้ลง State

      if (profileStr) {
        const localProfile = JSON.parse(profileStr);
        const ownerId = localProfile.pet_owner_id ?? localProfile.pet_owners_id; // ดึงรหัส ID เจ้าของสัตว์เลี้ยง

        const response = await fetch(`${API_URL}/profile/petowner/${ownerId}`); // ยิง API ดึงข้อมูลโปรไฟล์ล่าสุดจากเซิร์ฟเวอร์
        if (response.ok) {
          const freshProfile = await response.json();
          setProfileData(freshProfile); // อัปเดตข้อมูลล่าสุดลง State
          await SecureStore.setItemAsync("pet_owners", JSON.stringify(freshProfile)); // อัปเดตข้อมูลลงหน่วยความจำเครื่อง
        } else {
          setProfileData(localProfile); // หากดึงจากเซิร์ฟเวอร์ไม่สำเร็จ ให้ใช้ข้อมูลเดิมในเครื่องแสดงแทน
        }
      }
    } catch (error) {
      console.log("Fetch Profile Error:", error);
    } finally {
      setLoading(false); // ปิดตัวหมุนโหลดหน้าจอ
      setRefreshing(false); // ปิดตัวหมุนตอนดึงรีเฟรช
    }
  };

  // โหลดข้อมูลโปรไฟล์ใหม่ทุกครั้งที่เปิดเข้ามาหน้านี้
  useFocusEffect(
    useCallback(() => {
      fetchLatestProfile();
    }, [])
  );

  // ฟังก์ชันทำงานเมื่อผู้ใช้ดึงหน้าจอลงเพื่อรีเฟรชข้อมูล
  const onRefresh = () => {
    setRefreshing(true);
    fetchLatestProfile();
  };

  // ฟังก์ชันยืนยันและออกจากระบบ (ล้างข้อมูลล็อกอินออกจากเครื่อง)
  const handleLogout = () => {
    Alert.alert("ออกจากระบบ", "คุณต้องการออกจากระบบหรือไม่?", [
      { text: "ยกเลิก", style: "cancel" },
      {
        text: "ออกจากระบบ",
        style: "destructive",
        onPress: async () => {
          await SecureStore.deleteItemAsync("token"); // ลบ Token
          await SecureStore.deleteItemAsync("user"); // ลบข้อมูลบัญชีผู้ใช้
          await SecureStore.deleteItemAsync("pet_owners"); // ลบข้อมูลโปรไฟล์เจ้าของสัตว์เลี้ยง
          setIsLoggedIn(false); // เปลี่ยนสถานะแอปกลับไปหน้าเข้าสู่ระบบ
        },
      },
    ]);
  };

  // จัดเตรียมชื่อสำหรับแสดงบนการ์ดโปรไฟล์ (ชื่อ-นามสกุล หรือ Username)
  const displayName = profileData?.first_name
    ? `${profileData.first_name} ${profileData.last_name || ''}`.trim()
    : (profileData?.username || 'เจ้าของสัตว์เลี้ยง');

  // แปลงรหัสเพศเป็นคำภาษาไทย
  const translateGender = (gender) => {
    switch (gender) {
      case 'male': return 'ชาย';
      case 'female': return 'หญิง';
      case 'other': return 'อื่นๆ';
      case 'prefer_not_to_say': return 'ไม่ระบุ';
      default: return 'ไม่ระบุ';
    }
  };

  // รวมข้อมูลที่อยู่แต่ละส่วนเข้าด้วยกันเป็นข้อความเดียว
  const formatAddress = () => {
    if (!profileData) return 'ยังไม่ได้กรอกข้อมูลที่อยู่';
    const parts = [
      profileData.address_line,
      profileData.subdistrict ? `ต.${profileData.subdistrict}` : null,
      profileData.district ? `อ.${profileData.district}` : null,
      profileData.province ? `จ.${profileData.province}` : null,
      profileData.postal_code,
    ].filter(Boolean);

    return parts.length > 0 ? parts.join(' ') : 'ยังไม่ได้กรอกข้อมูลที่อยู่';
  };

  // ฟังก์ชันขอรหัส OTP ทางอีเมลเพื่อเปลี่ยนรหัสผ่าน
  const handleRequestChangePassword = () => {
    if (!userData?.email) {
      return Alert.alert("แจ้งเตือน", "ไม่พบข้อมูลอีเมลของคุณ กรุณารอโหลดข้อมูลสักครู่ หรือล็อกอินใหม่อีกครั้ง");
    }

    Alert.alert("เปลี่ยนรหัสผ่าน", "ระบบจะส่งรหัส OTP ไปที่อีเมลของคุณเพื่อยืนยันตัวตน", [
      { text: "ยกเลิก", style: "cancel" },
      {
        text: "ส่ง OTP",
        onPress: async () => {
          try {
            const response = await fetch(`${API_URL}/request-otp`, {
              method: "POST", // ยิง API ขอส่งรหัส OTP ไปยังอีเมลผู้ใช้
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ email: userData.email }),
            });

            if (response.ok) {
              navigation.navigate("ChangePasswordOTP", { email: userData.email }); // ไปหน้ากรอกรหัส OTP
            } else {
              const result = await response.json();
              Alert.alert("ผิดพลาด", result.message || "ไม่สามารถส่ง OTP ได้");
            }
          } catch (error) {
            console.log(error);
            Alert.alert("ผิดพลาด", "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้");
          }
        },
      },
    ]);
  };

  // ส่วนของ UI
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>โปรไฟล์</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#96B9D7']} />
        }
      >
        {loading && !refreshing ? (
          <ActivityIndicator size="large" color="#2C4A6F" style={{ marginVertical: 40 }} />
        ) : (
          <>
            {/* Profile Card (การ์ดข้อมูลรูปโปรไฟล์ ชื่อ อีเมล และปุ่มแก้ไข) */}
            <View style={styles.profileCard}>
              <View style={styles.profileHeaderRow}>
                <View style={styles.avatarContainer}>
                  {profileData?.profile_image_url ? (
                    <Image source={{ uri: profileData.profile_image_url }} style={styles.avatarImage} />
                  ) : (
                    <Feather name="user" size={36} color="#96B9D7" />
                  )}
                </View>

                <View style={styles.profileMainInfo}>
                  <Text style={styles.nameText} numberOfLines={1}>{displayName}</Text>
                  <Text style={styles.emailText} numberOfLines={1}>{userData?.email || 'ไม่มีอีเมล'}</Text>

                  <View style={styles.badge}>
                    <MaterialCommunityIcons name="shield-check-outline" size={13} color="#2C4A6F" style={{ marginRight: 4 }} />
                    <Text style={styles.badgeText}>เจ้าของสัตว์เลี้ยง</Text>
                  </View>
                </View>
              </View>

              {/* ปุ่มแก้ไขโปรไฟล์ */}
              <TouchableOpacity
                style={styles.editProfileBtn}
                onPress={() => navigation.navigate("EditProfile")}
                activeOpacity={0.85}
              >
                <Feather name="edit-2" size={14} color="#FFF" style={{ marginRight: 6 }} />
                <Text style={styles.editProfileBtnText}>แก้ไขโปรไฟล์</Text>
              </TouchableOpacity>
            </View>

            {/* ข้อมูลทั่วไป (เพศ เบอร์โทรศัพท์ และที่อยู่) */}
            <View style={styles.infoCard}>
              <Text style={styles.infoSectionTitle}>ข้อมูลทั่วไป</Text>

              <View style={styles.infoRow}>
                <View style={styles.infoLabelGroup}>
                  <Feather name="user" size={16} color="#5C8BB6" style={{ marginRight: 8 }} />
                  <Text style={styles.infoLabel}>เพศ</Text>
                </View>
                <Text style={styles.infoValue}>{translateGender(profileData?.gender)}</Text>
              </View>

              <View style={styles.infoRow}>
                <View style={styles.infoLabelGroup}>
                  <Feather name="phone" size={16} color="#5C8BB6" style={{ marginRight: 8 }} />
                  <Text style={styles.infoLabel}>เบอร์โทรศัพท์</Text>
                </View>
                <Text style={styles.infoValue}>{profileData?.phone || 'ไม่ได้ระบุ'}</Text>
              </View>

              <View style={[styles.infoRow, { borderBottomWidth: 0, flexDirection: 'column', alignItems: 'flex-start', paddingBottom: 4 }]}>
                <View style={styles.infoLabelGroup}>
                  <Feather name="map-pin" size={16} color="#5C8BB6" style={{ marginRight: 8 }} />
                  <Text style={styles.infoLabel}>ที่อยู่</Text>
                </View>

                {/* บล็อกจัดแสดงที่อยู่ให้มีระเบียบ */}
                <View style={styles.addressBox}>
                  <Text style={styles.addressValueText}>{formatAddress()}</Text>
                </View>
              </View>
            </View>

            {/* Menu Items (เมนูทางลัดไปยังหน้าต่างๆ และการจัดการบัญชี) */}
            <View style={styles.menuCard}>
              <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate("Clinic")} activeOpacity={0.7}>
                <View style={styles.iconWrap}>
                  <Feather name="calendar" size={18} color="#2C4A6F" />
                </View>
                <Text style={styles.menuText}>นัดหมายคลินิก</Text>
                <Feather name="chevron-right" size={18} color="#94A3B8" />
              </TouchableOpacity>

              <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate("My Pets")} activeOpacity={0.7}>
                <View style={styles.iconWrap}>
                  <MaterialCommunityIcons name="paw" size={18} color="#2C4A6F" />
                </View>
                <Text style={styles.menuText}>สัตว์เลี้ยงของฉัน</Text>
                <Feather name="chevron-right" size={18} color="#94A3B8" />
              </TouchableOpacity>

              <TouchableOpacity style={styles.menuItem} onPress={() => navigation.navigate("Scan QR")} activeOpacity={0.7}>
                <View style={styles.iconWrap}>
                  <Feather name="camera" size={18} color="#2C4A6F" />
                </View>
                <Text style={styles.menuText}>สแกนคิวอาร์โค้ด</Text>
                <Feather name="chevron-right" size={18} color="#94A3B8" />
              </TouchableOpacity>

              <TouchableOpacity style={styles.menuItem} onPress={handleRequestChangePassword} activeOpacity={0.7}>
                <View style={styles.iconWrap}>
                  <Feather name="lock" size={18} color="#2C4A6F" />
                </View>
                <Text style={styles.menuText}>เปลี่ยนรหัสผ่าน</Text>
                <Feather name="chevron-right" size={18} color="#94A3B8" />
              </TouchableOpacity>

              <TouchableOpacity style={[styles.menuItem, { borderBottomWidth: 0 }]} onPress={handleLogout} activeOpacity={0.7}>
                <View style={[styles.iconWrap, { backgroundColor: '#FEF2F2' }]}>
                  <Feather name="log-out" size={18} color="#DC2626" />
                </View>
                <Text style={[styles.menuText, { color: '#DC2626' }]}>ออกจากระบบ</Text>
                <Feather name="chevron-right" size={18} color="#94A3B8" />
              </TouchableOpacity>
            </View>
          </>
        )}

        <View style={{ height: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F8FB' }, // พื้นหลังหลัก
  header: {
    backgroundColor: '#20435C', // สีแถบส่วนหัว
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    alignItems: 'center', // จัดหัวข้อกึ่งกลางแนวนอน
    justifyContent: 'center', // จัดหัวข้อกึ่งกลางแนวตั้ง
  },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF', lineHeight: 24 }, // ตัวอักษรหัวข้อส่วนบน
  scrollContent: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 30 }, // ระยะห่างรอบเนื้อหา ScrollView

  profileCard: {
    backgroundColor: '#FFFFFF', // พื้นหลังการ์ดสีขาว
    borderRadius: 16, // มุมโค้ง
    padding: 16, // ระยะห่างภายใน
    marginBottom: 12, // ระยะห่างด้านล่าง
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#E2EBF2', // สีขอบ
  },
  profileHeaderRow: {
    flexDirection: 'row', // จัดรูปโปรไฟล์คู่กับข้อมูลด้านขวาแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    marginBottom: 14, // ระยะห่างเหนือปุ่มแก้ไขโปรไฟล์
  },
  avatarContainer: {
    width: 68, // ความกว้างวงกลมรูป
    height: 68, // ความสูงวงกลมรูป
    borderRadius: 34, // มุมโค้งวงกลม
    borderWidth: 2, // ขอบสีฟ้า
    borderColor: '#96B9D7',
    justifyContent: 'center', // จัดไอคอนกึ่งกลางแนวตั้ง
    alignItems: 'center', // จัดไอคอนกึ่งกลางแนวนอน
    overflow: 'hidden', // ตัดส่วนเกินรูปภาพ
    backgroundColor: '#F0F5FA', // พื้นหลังตอนไม่มีรูป
  },
  avatarImage: { width: '100%', height: '100%' }, // รูปโปรไฟล์เต็มกรอบวงกลม
  profileMainInfo: { marginLeft: 14, flex: 1 }, // กล่องชื่อ อีเมล และป้ายสถานะ
  nameText: { fontSize: 18, fontWeight: 'bold', color: '#1E3A5F' }, // ชื่อผู้ใช้
  emailText: { fontSize: 13, color: '#64748B', marginTop: 2, marginBottom: 6 }, // อีเมลผู้ใช้
  badge: {
    flexDirection: 'row', // จัดไอคอนโล่กับข้อความแนวนอน
    alignItems: 'center',
    backgroundColor: '#EBF3FA', // พื้นหลังสีฟ้าอ่อน
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8, // มุมโค้ง
    alignSelf: 'flex-start', // กว้างพอดีกับข้อความ
  },
  badgeText: { fontSize: 11, color: '#2C4A6F', fontWeight: 'bold' }, // ตัวอักษรป้ายสถานะเจ้าของสัตว์เลี้ยง

  editProfileBtn: {
    flexDirection: 'row', // จัดไอคอนดินสอกับข้อความแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    justifyContent: 'center', // จัดกึ่งกลางแนวนอน
    backgroundColor: '#2C4A6F', // พื้นหลังสีน้ำเงินเข้ม
    height: 40, // ความสูงปุ่ม
    borderRadius: 10, // มุมโค้ง
  },
  editProfileBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold' }, // ตัวอักษรปุ่มแก้ไขโปรไฟล์

  // สไตล์ของการ์ด "ข้อมูลทั่วไป"
  infoCard: {
    backgroundColor: '#FFFFFF', // พื้นหลังการ์ดสีขาว
    borderRadius: 16, // มุมโค้ง
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2EBF2',
  },
  infoSectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1E3A5F',
    marginBottom: 12,
    borderBottomWidth: 1, // เส้นคั่นใต้หัวข้อการ์ด
    borderBottomColor: '#F1F5F9',
    paddingBottom: 8
  },
  infoRow: {
    flexDirection: 'row', // จัดหัวข้อซ้ายและค่าข้อมูลขวาแนวนอน
    justifyContent: 'space-between', // กระจายซ้าย-ขวา
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    paddingVertical: 10,
    borderBottomWidth: 1, // เส้นคั่นบางๆ ระหว่างแถว
    borderBottomColor: '#F8FAFC'
  },
  infoLabelGroup: {
    flexDirection: 'row', // จัดไอคอนคู่กับข้อความหัวข้อแนวนอน
    alignItems: 'center',
  },
  infoLabel: { fontSize: 13, color: '#64748B', fontWeight: '500' }, // ข้อความหัวข้อฝั่งซ้าย
  infoValue: { fontSize: 13, fontWeight: 'bold', color: '#1E3A5F' }, // ข้อความค่าข้อมูลฝั่งขวา

  addressBox: {
    width: '100%', // กว้างเต็มการ์ด
    backgroundColor: '#F8FAFC', // พื้นหลังกล่องที่อยู่สีเทาอ่อนมาก
    borderRadius: 10, // มุมโค้ง
    padding: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  addressValueText: { fontSize: 13, color: '#1E3A5F', lineHeight: 20, fontWeight: '500' }, // ข้อความที่อยู่

  menuCard: {
    backgroundColor: '#FFFFFF', // พื้นหลังการ์ดเมนูสีขาว
    borderRadius: 16, // มุมโค้ง
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E2EBF2',
  },
  menuItem: {
    flexDirection: 'row', // จัดไอคอน ชื่อเมนู และลูกศรแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    paddingVertical: 14, // ระยะห่างบนล่างของแต่ละแถวเมนู
    borderBottomWidth: 1, // เส้นคั่นระหว่างรายการเมนู
    borderBottomColor: '#F1F5F9',
  },
  iconWrap: {
    width: 36, // ความกว้างกล่องไอคอน
    height: 36, // ความสูงกล่องไอคอน
    borderRadius: 10, // มุมโค้ง
    backgroundColor: '#EBF3FA', // พื้นหลังสีฟ้าอ่อน
    justifyContent: 'center', // จัดไอคอนกึ่งกลางแนวตั้ง
    alignItems: 'center', // จัดไอคอนกึ่งกลางแนวนอน
    marginRight: 12, // ระยะห่างด้านขวา
  },
  menuText: { flex: 1, fontSize: 14, fontWeight: '600', color: '#1E3A5F' }, // ชื่อเมนู
});