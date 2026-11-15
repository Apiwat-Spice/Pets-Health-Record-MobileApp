import { StatusBar } from "expo-status-bar";
import React, { useState, useCallback } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Image,
  RefreshControl
} from "react-native";
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import * as SecureStore from 'expo-secure-store';
import { useFocusEffect } from '@react-navigation/native';
import { API_URL } from '../../config';

// ฟังก์ชันแปลงวันที่
const formatThaiDate = (dateString) => {
  if (!dateString) return '-'; // ถ้าไม่มีข้อมูลวันที่ส่งมา ให้คืนค่าขีด -
  const datePart = String(dateString).split('T')[0].split(' ')[0]; // ตัดเอาเฉพาะส่วนวันที่ YYYY-MM-DD
  const parts = datePart.split('-'); // แยกปี เดือน วัน ออกจากกันด้วยเครื่องหมายขีด
  if (parts.length !== 3) return dateString; // ถ้ารูปแบบไม่ครบให้คืนค่าเดิมกลับไป

  const year = parseInt(parts[0], 10); // แปลงปีเป็นตัวเลข
  const monthIndex = parseInt(parts[1], 10) - 1; // แปลงเดือนเป็น 0-11
  const day = parseInt(parts[2], 10); // แปลงวันที่เป็นตัวเลข

  if (isNaN(year) || isNaN(monthIndex) || isNaN(day) || monthIndex < 0 || monthIndex > 11) { // เช็คว่าเป็นตัวเลขวันที่ที่ถูกต้องไหม
    return dateString; // ถ้าแปลงไม่ได้ให้คืนค่าเดิม
  }

  const thaiMonths = [ // อาเรย์ชื่อย่อเดือนทั้ง 12 เดือน
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
  ];

  const thaiYear = year < 2400 ? year + 543 : year; // ถ้าเป็นปี ค.ศ. บวก 543 เป็น พ.ศ.
  return `${day} ${thaiMonths[monthIndex]} ${thaiYear}`; // คืนค่าวันที่แบบไทย
};

// Component หลักของหน้า Dashboard
export default function Dashboard({ navigation }) {
  // State เก็บข้อมูลในหน้าจอ
  const [ownerName, setOwnerName] = useState(""); // เก็บชื่อเจ้าของสัตว์เลี้ยง
  const [ownerImage, setOwnerImage] = useState(""); // เก็บลิงก์รูปโปรไฟล์เจ้าของ
  const [dashboardData, setDashboardData] = useState({ // เก็บข้อมูลสรุปทั้งหมดของหน้า Dashboard
    petCount: 0, // จำนวนสัตว์เลี้ยงทั้งหมด
    pendingCount: 0, // จำนวนนัดหมายที่รออนุมัติ
    historyCount: 0, // จำนวนประวัติการรักษาทั้งหมด
    upcoming: null, // ข้อมูลนัดหมายล่วงหน้าล่าสุด 1 รายการ
    recentHistories: [] // รายการประวัติการรักษาล่าสุด
  });
  const [isLoading, setIsLoading] = useState(true); // โหลดข้อมูล
  const [refreshing, setRefreshing] = useState(false); // ดึงหน้าจอเพื่อรีเฟรช

  // ฟังก์ชันดึงข้อมูลหน้า Dashboard
  const fetchDashboardData = useCallback(async () => {
    try {
      const ownerString = await SecureStore.getItemAsync('pet_owners'); // ดึงข้อมูลผู้ใช้ที่ล็อกอินจากเครื่อง
      if (ownerString) { // เช็คว่ามีข้อมูลผู้ใช้ในเครื่องหรือไม่
        const owner = JSON.parse(ownerString); // แปลงข้อมูล JSON String เป็น Object
        setOwnerName(owner.first_name || owner.pet_owner_name || "ผู้ใช้งาน"); // ชื่อที่จะแสดงข้างบนตรงคำทักทาย
        setOwnerImage(owner.profile_image_url || ""); // รูปโปรไฟล์มุมขวาบน

        const ownerId = owner.pet_owner_id ?? owner.pet_owners_id; // ดึงรหัส ID ของเจ้าของสัตว์เลี้ยง

        const response = await fetch(`${API_URL}/pets/dashboard/${ownerId}`); // ยิง API ขอข้อมูลหน้า Dashboard
        if (response.ok) { // เช็คว่าเซิร์ฟเวอร์ตอบกลับสำเร็จ (Status 200)
          const data = await response.json(); // แปลงผลลัพธ์เป็น JSON
          setDashboardData(data); // นำข้อมูลไปอัปเดตลง State
        }
      }
    } catch (error) {
      console.log("Fetch Dashboard Error:", error); // แสดง Error ใน Console กรณีเชื่อมต่อพลาด
    } finally {
      setIsLoading(false); // ปิดตัวหมุนโหลดหน้าจอหลัก
      setRefreshing(false); // ปิดตัวหมุนตอนดึงรีเฟรช
    }
  }, []);

  // โหลดข้อมูลใหม่ทุกครั้งที่สลับกลับมาหน้านี้
  useFocusEffect(
    useCallback(() => {
      fetchDashboardData(); // เรียกฟังก์ชันดึงข้อมูล Dashboard
    }, [fetchDashboardData])
  );

  // ฟังก์ชันทำงานเมื่อผู้ใช้ดึงหน้าจอลงเพื่อรีเฟรช
  const onRefresh = useCallback(() => {
    setRefreshing(true); // เปิดสถานะกำลังรีเฟรช
    fetchDashboardData(); // ดึงข้อมูลจากเซิร์ฟเวอร์ใหม่
  }, [fetchDashboardData]);

  // ฟังก์ชันแปลชื่อประเภทบริการเป็นภาษาไทย
  const translateTreatmentType = (type) => {
    if (!type) return 'ประวัติการรักษา'; // ถ้าไม่มีชื่อบริการให้ใช้คำกลางๆ
    switch (type.trim()) { // ตัดช่องว่างหน้าหลังแล้วเช็คเงื่อนไข
      case 'Health Checkup': return 'ตรวจสุขภาพประจำปี';
      case 'Vaccination': return 'ฉีดวัคซีน';
      case 'Sick Visit / Consultation': return 'ตรวจรักษาอาการป่วย';
      case 'Spay / Neuter': return 'ทำหมัน';
      case 'Grooming': return 'อาบน้ำตัดขน';
      case 'Bathing': return 'อาบน้ำ';
      case 'Haircut': return 'ตัดขน';
      case 'Boarding': return 'ฝากเลี้ยง';
      case 'Grooming / Boarding': return 'อาบน้ำตัดขน / ฝากเลี้ยง';
      default: return type; // ถ้าไม่ตรงกับคำไหนให้แสดงข้อความเดิม
    }
  };

  // แสดงหน้าโหลดข้อมูลถ้ายังดึงข้อมูลครั้งแรกไม่เสร็จ
  if (isLoading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#96B9D7" />
      </View>
    );
  }

  // ส่วนของ UI
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#2C4A6F']}
            tintColor="#2C4A6F"
          />
        }
      >
        {/* ส่วนหัวและรูปโปรไฟล์ */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>สวัสดี, {ownerName}</Text>
            <Text style={styles.subGreeting}>ยินดีต้อนรับสู่ระบบดูแลสัตว์เลี้ยง</Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Profile')}
            style={styles.avatarTouchable}
          >
            {ownerImage ? (
              <Image source={{ uri: ownerImage }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Feather name="user" size={20} color="#FFF" />
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* แถบแจ้งเตือนคำขอนัดหมายที่รออนุมัติ */}
        {dashboardData.pendingCount > 0 && (
          <TouchableOpacity
            style={styles.alertBanner}
            activeOpacity={0.85}
            onPress={() => {
              navigation.navigate('Clinic', {
                switchTab: 'history',
                initialFilter: 'pending'
              });
            }}
          >
            <View style={styles.alertIconContainer}>
              <Feather name="bell" size={18} color="#D97706" />
            </View>
            <View style={styles.alertTextContainer}>
              <Text style={styles.alertTitle}>
                มีคำขอนัดหมายรออนุมัติ ({dashboardData.pendingCount} รายการ)
              </Text>
              <Text style={styles.alertSubTitle}>
                แตะเพื่อตรวจสอบสถานะกับทางคลินิก
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color="#D97706" />
          </TouchableOpacity>
        )}

        {/* การ์ดจำนวนสัตว์เลี้ยงและประวัติทั้งหมด */}
        <View style={styles.summaryRow}>
          <TouchableOpacity
            style={[styles.summaryCard, styles.cardDeepBlue]}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('MyPets')}
          >
            <View style={styles.summaryIconBox}>
              <MaterialCommunityIcons name="paw" size={22} color="#FFF" />
            </View>
            <Text style={styles.summaryLabel}>สัตว์เลี้ยงของคุณ</Text>
            <Text style={styles.summaryNumber}>{dashboardData.petCount} ตัว</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.summaryCard, styles.cardSoftBlue]}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('AllVisitHistory')}
          >
            <View style={styles.summaryIconBox}>
              <Feather name="clock" size={20} color="#FFF" />
            </View>
            <Text style={styles.summaryLabel}>ประวัติทั้งหมด</Text>
            <Text style={styles.summaryNumber}>{dashboardData.historyCount} รายการ</Text>
          </TouchableOpacity>
        </View>

        {/* ส่วนแสดงนัดหมายล่วงหน้า */}
        <View style={styles.sectionHeader}>
          <Feather name="calendar" size={16} color="#D97706" style={{ marginRight: 6 }} />
          <Text style={[styles.sectionTitle, { color: "#D97706" }]}>นัดหมายล่วงหน้า</Text>
        </View>

        {dashboardData.upcoming ? (
          <TouchableOpacity
            style={styles.upcomingCard}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('AppointmentDetail', { appointmentId: dashboardData.upcoming.appointment_id })}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.upcomingTitle}>{translateTreatmentType(dashboardData.upcoming.title)}</Text>
              <View style={styles.badgeSoon}>
                <Text style={styles.badgeSoonText}>ยืนยันแล้ว</Text>
              </View>
            </View>

            <View style={styles.dateRow}>
              <Feather name="clock" size={13} color="#D97706" style={{ marginRight: 6 }} />
              <Text style={styles.dateText}>
                {formatThaiDate(dashboardData.upcoming.appointment_date)} • {dashboardData.upcoming.appointment_time?.substring(0, 5)} น.
              </Text>
            </View>

            <View style={styles.rowBetween}>
              <View style={styles.badgePetOrange}>
                <Text style={styles.badgePetOrangeText}>{dashboardData.upcoming.pet_name}</Text>
              </View>
              <Text style={styles.clinicName}>
                {dashboardData.upcoming.clinic_name}
              </Text>
            </View>
          </TouchableOpacity>
        ) : (
          <View style={[styles.upcomingCard, styles.emptyCardUpcoming]}>
            <Feather name="calendar" size={28} color="#D97706" style={{ marginBottom: 6 }} />
            <Text style={styles.emptyUpcomingText}>ไม่มีรายการนัดหมายที่ยืนยันแล้วในขณะนี้</Text>
          </View>
        )}

        {/* ส่วนแสดงประวัติการรักษาล่าสุด */}
        <View style={styles.sectionHeader}>
          <MaterialCommunityIcons name="heart-pulse" size={18} color="#5C8BB6" style={{ marginRight: 6 }} />
          <Text style={[styles.sectionTitle, { color: "#1E3A5F" }]}>ประวัติการรักษาล่าสุด</Text>
        </View>

        {dashboardData.recentHistories && dashboardData.recentHistories.length > 0 ? (
          dashboardData.recentHistories.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={styles.historyCard}
              activeOpacity={0.85}
              onPress={() => {
                if (item.pet_id) {
                  navigation.navigate('PetDetail', {
                    petId: item.pet_id,
                    initialTab: 'health'
                  });
                }
              }}
            >
              <View style={styles.rowBetween}>
                <Text style={styles.historyTitle} numberOfLines={1}>
                  {translateTreatmentType(
                    item.appointments?.title ||
                    item.appointments?.type ||
                    item.treatment
                  )}
                </Text>
                <View style={styles.badgeDate}>
                  <Text style={styles.badgeDateText}>{formatThaiDate(item.visit_date)}</Text>
                </View>
              </View>

              <Text style={styles.historyDesc} numberOfLines={1}>
                {item.diagnosis || item.symptoms || 'บันทึกการเข้ารับบริการเรียบร้อย'}
              </Text>

              <View style={[styles.rowBetween, { marginTop: 12, alignItems: 'flex-end' }]}>
                <View style={styles.badgePetBlue}>
                  <MaterialCommunityIcons name="paw" size={12} color="#2C4A6F" style={{ marginRight: 4 }} />
                  <Text style={styles.badgePetBlueText}>{item.pet_name}</Text>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.historyVetText}>
                    {item.vet_name}
                  </Text>
                  <Text style={styles.historyClinicText}>
                    {item.clinic_name}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          ))
        ) : (
          <View style={[styles.historyCard, styles.emptyCardHistory]}>
            <MaterialCommunityIcons name="clipboard-text-outline" size={28} color="#5C8BB6" style={{ marginBottom: 6 }} />
            <Text style={styles.emptyHistoryText}>ยังไม่มีประวัติการรักษาในระบบ</Text>
          </View>
        )}

        <View style={{ height: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F4F8FB" },
  container: { flex: 1, backgroundColor: "#F4F8FB" },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F4F8FB' }, // จัดตัวหมุนให้อยู่กลางจอ
  scrollContent: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 30 },

  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  greeting: { fontSize: 20, fontWeight: "bold", color: "#1E3A5F" }, // คำทักทาย
  subGreeting: { fontSize: 13, color: "#64748B", marginTop: 2 }, // ข้อความรอง
  avatarTouchable: { padding: 2 }, // รูปโปรไฟล์
  avatarPlaceholder: { width: 44, height: 44, borderRadius: 22, backgroundColor: "#96B9D7", justifyContent: 'center', alignItems: 'center' }, // รูปโปรไฟล์วงกลม
  avatarImage: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: '#FFFFFF' }, // ขอบรูปโปรไฟล์

  alertBanner: {
    flexDirection: "row", // จัดเรียงแนวนอน
    backgroundColor: "#FFFBEB", // พื้นหลัง
    borderRadius: 14, // มุม
    padding: 14, // ระยะห่างภายใน
    marginBottom: 16, // ระยะห่างด้านล่าง
    alignItems: "center", // จัดกึ่งกลางแนวตั้ง
    borderWidth: 1, // ความหนาเส้นขอบ
    borderColor: "#FDE68A", // สีเส้นขอบเหลืองอ่อน
  },
  alertIconContainer: { marginRight: 10, backgroundColor: "#FEF3C7", padding: 8, borderRadius: 10 }, // กล่องพื้นหลังไอคอนกระดิ่ง
  alertTextContainer: { flex: 1 }, // ขยายกล่องข้อความให้เต็มพื้นที่ที่เหลือ
  alertTitle: { fontSize: 13, fontWeight: "bold", color: "#B45309" }, // หัวข้อแจ้งเตือน
  alertSubTitle: { fontSize: 11, color: "#D97706", marginTop: 2 }, // ข้อความรองแจ้งเตือน

  summaryRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 16 }, // จัดการ์ด 2 ใบ
  summaryCard: {
    width: "48%", // ความกว้าง
    borderRadius: 16, // มุม
    padding: 16, // ระยะห่างภายใน
    justifyContent: "center", // จัดเนื้อหากึ่งกลางแนวตั้ง
  },
  cardDeepBlue: { backgroundColor: "#2C4A6F" }, // สีพื้นหลังการ์ดน้ำเงินเข้ม
  cardSoftBlue: { backgroundColor: "#7CA4CC" }, // สีพื้นหลังการ์ดฟ้าอ่อน
  summaryIconBox: { marginBottom: 8 }, // ระยะห่างใต้ไอคอนในการ์ด
  summaryLabel: { color: "#F0F6FA", fontSize: 12, fontWeight: "500", marginBottom: 2 }, // ชื่อหัวข้อในการ์ดสรุป
  summaryNumber: { color: "#FFFFFF", fontSize: 22, fontWeight: "bold" }, // ขนาดตัวเลขในการ์ด

  sectionHeader: { flexDirection: "row", alignItems: "center", marginBottom: 10, marginTop: 4 }, // หัวข้อแต่ละหมวดหมู่
  sectionTitle: { fontSize: 15, fontWeight: "bold" }, // ตัวอักษรหัวข้อหมวดหมู่

  upcomingCard: {
    backgroundColor: "#FFFBEB", // พื้นหลัง
    borderRadius: 16, // มุมโค้ง
    borderWidth: 1, // ขอบหนา
    borderColor: "#FDE68A", // สีขอบ
    padding: 16, // ระยะห่างภายใน
    marginBottom: 16, // ระยะห่างด้านล่าง
  },
  emptyCardUpcoming: {
    alignItems: 'center', // จัดกึ่งกลางแนวนอน
    justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
    paddingVertical: 24, // เพิ่มความสูงบนล่าง
    backgroundColor: '#FFFBEB', // พื้นหลัง
    borderColor: '#FDE68A', // สีขอบ
  },
  emptyUpcomingText: { color: '#B45309', fontSize: 13, fontWeight: '500' }, // ข้อความตอนไม่มีนัดหมาย

  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" }, // จัดซ้ายขวาในแถวเดียวกัน
  upcomingTitle: { fontSize: 15, fontWeight: "bold", color: "#B45309" }, // ชื่อบริการนัดหมาย
  badgeSoon: { backgroundColor: "#D97706", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }, // ป้ายสถานะ
  badgeSoonText: { color: "#FFFFFF", fontSize: 11, fontWeight: "bold" }, // ตัวอักษรในป้ายสถานะ
  dateRow: { flexDirection: "row", alignItems: "center", marginVertical: 8 }, // แถวแสดงวันเวลา
  dateText: { fontSize: 13, color: "#92400E", fontWeight: "600" }, // ตัวอักษรวันเวลา
  badgePetOrange: { backgroundColor: "#FEF3C7", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 }, // ป้ายชื่อสัตว์เลี้ยง
  badgePetOrangeText: { color: "#B45309", fontSize: 11, fontWeight: "bold" }, // ตัวอักษรชื่อสัตว์เลี้ยง
  clinicName: { fontSize: 12, color: "#D97706", fontWeight: "bold" }, // ชื่อคลินิก

  historyCard: {
    backgroundColor: "#FFFFFF", // พื้นหลัง
    borderRadius: 16, // มุม
    padding: 16, // ระยะห่างภายใน
    marginBottom: 12, // ระยะห่างระหว่างการ์ด
    borderWidth: 1, // ขอบ
    borderColor: "#E2EBF2", // สีขอบ
  },
  historyTitle: { fontSize: 15, fontWeight: "bold", color: "#2C4A6F", flex: 1, marginRight: 8 }, // หัวข้อประวัติการรักษา
  badgeDate: { backgroundColor: "#F0F5FA", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }, // ป้ายวันที่มุมขวา
  badgeDateText: { color: "#5C7694", fontSize: 11, fontWeight: "600" }, // ตัวอักษรวันที่
  historyDesc: { fontSize: 13, color: "#475569", marginTop: 6 }, // รายละเอียดอาการ/ผลตรวจ

  badgePetBlue: {
    flexDirection: 'row', // จัดไอคอนกับชื่อแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    backgroundColor: "#EBF3FA", // พื้นหลัง
    paddingHorizontal: 9, // ระยะห่างซ้ายขวา
    paddingVertical: 4, // ระยะห่างบนล่าง
    borderRadius: 8 // มุม
  },
  badgePetBlueText: { color: "#2C4A6F", fontSize: 11, fontWeight: "bold" }, // ชื่อสัตว์เลี้ยง

  emptyCardHistory: {
    alignItems: 'center', // จัดกึ่งกลางแนวนอน
    justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
    paddingVertical: 24, // ระยะห่างบนล่าง
    backgroundColor: '#FFFFFF', // พื้นหลังสีขาว
    borderColor: '#E2EBF2', // สีขอบ
  },
  emptyHistoryText: { color: '#5C8BB6', fontSize: 13, fontWeight: '500' }, // ข้อความตอนไม่มีประวัติ

  historyVetText: { fontSize: 11, fontWeight: 'bold', color: '#1E3A5F', textAlign: 'right' }, // ชื่อสัตวแพทย์
  historyClinicText: { fontSize: 11, fontWeight: 'bold', color: '#5C8BB6', marginTop: 2, textAlign: 'right' }, // ชื่อคลินิก
});