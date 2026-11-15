import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { calcAge, formatWeight, formatThaiDate, translateTitle } from './PetUtils';

// Component แสดงข้อมูลทั่วไป ข้อควรระวัง และนัดหมายล่วงหน้าของสัตว์เลี้ยง
export default function PetGeneralTab({ pet, latestWeight, cautions, upcoming, uploadingImage, onPickImage, navigation }) {
  // แสดงผลค่าน้ำหนักล่าสุด (ถ้ามีการชั่งในการตรวจ) หรือถอยกลับไปใช้ค่าเริ่มต้น
  const displayWeight = formatWeight(latestWeight ?? pet?.weight);

  // ส่วนของ UI
  return (
    <View style={styles.container}>
      {/* การ์ดที่ 1: ข้อมูลพื้นฐาน */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>ข้อมูลพื้นฐาน</Text>

        {/* รูปโปรไฟล์สัตว์เลี้ยงตรงกลางพร้อมปุ่มกดเปลี่ยนรูป */}
        <View style={styles.avatarCenter}>
          <TouchableOpacity
            style={styles.avatarWrap}
            onPress={onPickImage}
            disabled={uploadingImage}
            activeOpacity={0.85}
          >
            {uploadingImage ? (
              <View style={styles.uploadingOverlay}>
                <ActivityIndicator size="small" color="#FFF" />
              </View>
            ) : (
              <>
                {pet?.pet_image_url ? (
                  <Image source={{ uri: pet.pet_image_url }} style={styles.avatarImage} />
                ) : (
                  <View style={styles.placeholderAvatar}>
                    <Feather name="image" size={36} color="#94A3B8" />
                  </View>
                )}
                <View style={styles.editBadge}>
                  <Feather name="camera" size={12} color="#FFF" />
                </View>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* ตารางรายละเอียดข้อมูล */}
        <View style={styles.infoList}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>สายพันธุ์ (ชนิด)</Text>
            <Text style={styles.infoValue}>{pet?.animal_type || 'สุนัข'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>พันธุ์</Text>
            <Text style={styles.infoValue}>{pet?.species || 'ไม่ระบุพันธุ์'}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>อายุ</Text>
            <Text style={styles.infoValue}>{calcAge(pet?.birthdate, true)}</Text>
          </View>

          {/* แสดงค่าน้ำหนักอัปเดตล่าสุด */}
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>น้ำหนักล่าสุด</Text>
            <View style={styles.weightValueBadge}>
              <MaterialCommunityIcons name="scale-bathroom" size={14} color="#2563EB" style={{ marginRight: 4 }} />
              <Text style={styles.weightValueText}>{displayWeight}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>สถานะระบบ</Text>
            <View style={styles.badgeVerified}>
              <Text style={styles.badgeVerifiedText}>ยืนยันแล้ว</Text>
            </View>
          </View>
        </View>

        {/* ส่วนข้อควรระวังทางการแพทย์ */}
        <View style={styles.cautionSection}>
          <View style={styles.cautionHeader}>
            <Feather name="alert-triangle" size={14} color="#DC2626" style={{ marginRight: 6 }} />
            <Text style={styles.cautionTitle}>ข้อควรระวังทางการแพทย์ / แพ้ยา</Text>
          </View>
          <View style={styles.cautionContainer}>
            {cautions.length > 0 ? (
              cautions.map((item, index) => (
                <View key={index} style={styles.cautionItem}>
                  <Text style={styles.cautionBadgeText}>• {item}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.cautionEmptyText}>ไม่มีข้อควรระวังทางการแพทย์</Text>
            )}
          </View>
        </View>
      </View>

      {/* การ์ดที่ 2: นัดหมายล่วงหน้า */}
      <View style={styles.upcomingBox}>
        <View style={styles.upcomingHeader}>
          <Feather name="calendar" size={18} color="#D97706" />
          <Text style={styles.upcomingBoxTitle}> นัดหมายล่วงหน้า</Text>
        </View>

        {upcoming && upcoming.length > 0 ? (
          <TouchableOpacity
            style={styles.upcomingCardInner}
            activeOpacity={0.8}
            onPress={() => {
              if (upcoming[0].appointment_id && navigation) {
                navigation.navigate('AppointmentDetail', {
                  appointmentId: upcoming[0].appointment_id, // ส่งรหัสนัดหมายไปหน้ารายละเอียด
                });
              }
            }}
          >
            {/* แถวบน: ชื่อบริการนัดหมายและลูกศร */}
            <View style={styles.upcomingRowTop}>
              <Text style={styles.upcomingInnerTitle}>
                {translateTitle(upcoming[0].title, 'นัดหมายเข้ารับบริการ')}
              </Text>
              <Feather name="chevron-right" size={18} color="#D97706" />
            </View>

            {/* ป้ายแสดงวันที่และเวลานัดหมาย */}
            <View style={styles.upcomingBadgeRow}>
              <View style={styles.upcomingDateBadge}>
                <Feather name="clock" size={12} color="#FFF" style={{ marginRight: 4 }} />
                <Text style={styles.upcomingDateText}>
                  {formatThaiDate(upcoming[0].appointment_date)}
                  {upcoming[0].appointment_time ? ` • ${upcoming[0].appointment_time.substring(0, 5)} น.` : ''}
                </Text>
              </View>
            </View>

            {/* ชื่อคลินิกที่นัดหมาย */}
            <Text style={styles.upcomingClinicName}>
              {upcoming[0].clinic_name || 'Happy Paws Clinic'}
            </Text>
          </TouchableOpacity>
        ) : (
          <Text style={styles.emptyUpcomingText}>ไม่มีรายการนัดหมายล่วงหน้า</Text>
        )}
      </View>
    </View>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  container: { flex: 1 }, // กล่องครอบหลัก
  card: {
    backgroundColor: '#FFF', // พื้นหลังการ์ดสีขาว
    borderRadius: 14, // มุมโค้ง
    padding: 16, // ระยะห่างภายใน
    marginBottom: 14, // ระยะห่างด้านล่าง
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#E2E8F0', // สีขอบ
    elevation: 1, // เงาบน Android
  },
  cardSectionTitle: {
    fontSize: 16, // ขนาดตัวอักษรหัวข้อ
    fontWeight: 'bold', // ตัวหนา
    color: '#20435C', // สีน้ำเงินเข้ม
    borderBottomWidth: 1, // เส้นคั่นด้านล่าง
    borderBottomColor: '#F1F5F9', // สีเส้นคั่น
    paddingBottom: 10, // ระยะห่างเหนือเส้นคั่น
    marginBottom: 14, // ระยะห่างใต้เส้นคั่น
  },
  avatarCenter: { alignItems: 'center', marginBottom: 18 }, // จัดรูปโปรไฟล์กึ่งกลางแนวนอน
  avatarWrap: {
    width: 96, // ความกว้างวงกลมรูป
    height: 96, // ความสูงวงกลมรูป
    borderRadius: 48, // มุมโค้งวงกลม
    backgroundColor: '#F1F5F9', // สีพื้นหลังตอนไม่มีรูป
    position: 'relative', // อ้างอิงตำแหน่งปุ่มกล้อง
    borderWidth: 3, // ขอบสีขาว
    borderColor: '#FFF',
    shadowColor: '#000', // สีเงา
    shadowOpacity: 0.1, // ความจางเงา
    shadowRadius: 4, // รัศมีเงา
    elevation: 2, // เงาบน Android
  },
  avatarImage: { width: '100%', height: '100%', borderRadius: 48 }, // รูปโปรไฟล์เต็มกรอบ
  placeholderAvatar: { width: '100%', height: '100%', borderRadius: 48, justifyContent: 'center', alignItems: 'center' }, // กล่องไอคอนตอนไม่มีรูป
  editBadge: {
    position: 'absolute', // วางซ้อนมุมขวาล่าง
    bottom: 0, // ชิดล่าง
    right: 0, // ชิดขวา
    backgroundColor: '#2563EB', // พื้นหลังสีน้ำเงิน
    width: 28, // ความกว้างปุ่มกล้อง
    height: 28, // ความสูงปุ่มกล้อง
    borderRadius: 14, // มุมโค้งวงกลม
    justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
    alignItems: 'center', // จัดกึ่งกลางแนวนอน
    borderWidth: 2, // ขอบสีขาว
    borderColor: '#FFF',
  },
  uploadingOverlay: {
    ...StyleSheet.absoluteFillObject, // ครอบเต็มพื้นที่วงกลมรูป
    backgroundColor: 'rgba(0,0,0,0.4)', // พื้นหลังมืดโปร่งแสงตอนอัปโหลด
    borderRadius: 48, // มุมโค้งวงกลม
    justifyContent: 'center', // จัดตัวหมุนกึ่งกลางแนวตั้ง
    alignItems: 'center', // จัดตัวหมุนกึ่งกลางแนวนอน
  },
  infoList: { marginBottom: 10 }, // กลุ่มรายการข้อมูลพื้นฐาน
  infoRow: {
    flexDirection: 'row', // จัดซ้าย-ขวาแนวนอน
    justifyContent: 'space-between', // กระจายซ้ายขวา
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    paddingVertical: 9, // ระยะห่างบนล่างแต่ละแถว
    borderBottomWidth: 1, // เส้นคั่นบางๆ
    borderBottomColor: '#F8FAFC', // สีเส้นคั่น
  },
  infoLabel: { fontSize: 13, color: '#64748B', fontWeight: '500' }, // หัวข้อข้อมูลฝั่งซ้าย
  infoValue: { fontSize: 13, fontWeight: 'bold', color: '#1E293B' }, // ค่าข้อมูลฝั่งขวา

  weightValueBadge: {
    flexDirection: 'row', // จัดไอคอนกับตัวเลขแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    backgroundColor: '#EFF6FF', // พื้นหลังสีฟ้าอ่อน
    paddingHorizontal: 8, // ระยะห่างซ้ายขวา
    paddingVertical: 3, // ระยะห่างบนล่าง
    borderRadius: 8, // มุมโค้ง
  },
  weightValueText: { fontSize: 13, fontWeight: 'bold', color: '#2563EB' }, // ตัวเลขน้ำหนักล่าสุด

  badgeVerified: { backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }, // ป้ายสถานะยืนยันแล้ว
  badgeVerifiedText: { color: '#16A34A', fontSize: 11, fontWeight: 'bold' }, // ตัวอักษรป้ายยืนยันแล้ว

  cautionSection: { marginTop: 10 }, // ส่วนข้อควรระวังทางการแพทย์
  cautionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 }, // แถวหัวข้อข้อควรระวัง
  cautionTitle: { fontSize: 13, fontWeight: 'bold', color: '#DC2626' }, // หัวข้อข้อควรระวังสีแดง
  cautionContainer: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FCA5A5', borderRadius: 10, padding: 12 }, // กล่องพื้นหลังสีแดงอ่อน
  cautionItem: { marginVertical: 2 }, // ระยะห่างแต่ละรายการ
  cautionBadgeText: { color: '#991B1B', fontSize: 12, fontWeight: '500' }, // ข้อความข้อควรระวัง
  cautionEmptyText: { color: '#94A3B8', fontSize: 12 }, // ข้อความตอนไม่มีข้อควรระวัง

  upcomingBox: {
    backgroundColor: '#FFFBEB', // พื้นหลังการ์ดนัดหมายสีเหลืองอ่อน
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#FDE68A', // สีขอบเหลือง
    borderRadius: 14, // มุมโค้ง
    padding: 16, // ระยะห่างภายใน
    marginBottom: 14, // ระยะห่างด้านล่าง
  },
  upcomingHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 }, // หัวข้อกล่องนัดหมายล่วงหน้า
  upcomingBoxTitle: { fontSize: 16, fontWeight: 'bold', color: '#D97706' }, // ตัวอักษรหัวข้อสีส้มเข้ม
  upcomingCardInner: {
    backgroundColor: '#FFF', // การ์ดย่อยสีขาวด้านใน
    borderRadius: 12, // มุมโค้ง
    padding: 14, // ระยะห่างภายใน
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#FEF3C7', // สีขอบอ่อน
    elevation: 1, // เงาบน Android
  },
  upcomingRowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, // แถวบนชื่อบริการกับลูกศร
  upcomingInnerTitle: { fontSize: 15, fontWeight: 'bold', color: '#B45309', marginBottom: 8 }, // ชื่อรายการนัดหมาย
  upcomingBadgeRow: { flexDirection: 'row', marginBottom: 8 }, // แถวป้ายวันเวลานัด
  upcomingDateBadge: {
    backgroundColor: '#D97706', // พื้นหลังป้ายเวลาสีส้ม
    flexDirection: 'row', // จัดไอคอนกับเวลาแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    paddingHorizontal: 10, // ระยะห่างซ้ายขวา
    paddingVertical: 4, // ระยะห่างบนล่าง
    borderRadius: 12, // มุมโค้งมน
  },
  upcomingDateText: { color: '#FFF', fontSize: 11, fontWeight: 'bold' }, // ตัวอักษรวันเวลาสีขาว
  upcomingClinicName: { fontSize: 12, color: '#92400E', fontWeight: '500', marginTop: 2 }, // ชื่อคลินิก
  emptyUpcomingText: { color: '#D97706', fontSize: 13, textAlign: 'center', paddingVertical: 12 }, // ข้อความตอนไม่มีนัดหมาย
});