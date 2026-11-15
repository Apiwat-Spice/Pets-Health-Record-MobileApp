import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, Pressable, ActivityIndicator, Alert, Linking, TouchableOpacity, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { API_URL } from '../../config';

// ฟังก์ชันแปลงวันที่เป็นรูปแบบไทย
const formatThaiDate = (dateString) => {
  if (!dateString) return '-'; // ถ้าไม่มีข้อมูลวันที่ให้คืนค่า -
  const datePart = String(dateString).split('T')[0].split(' ')[0]; // ตัดเอาเฉพาะส่วนวันที่ YYYY-MM-DD
  const parts = datePart.split('-'); // แยกปี เดือน วัน ออกจากกัน
  if (parts.length !== 3) return dateString; // ถ้ารูปแบบไม่ครบ 3 ส่วนให้คืนค่าเดิม

  const year = parseInt(parts[0], 10); // แปลงปีเป็นตัวเลข
  const monthIndex = parseInt(parts[1], 10) - 1; // แปลงเดือนเป็น 0-11
  const day = parseInt(parts[2], 10); // แปลงวันที่เป็นตัวเลข

  if (isNaN(year) || isNaN(monthIndex) || isNaN(day) || monthIndex < 0 || monthIndex > 11) { // เช็คว่าเป็นวันที่ที่ถูกต้องไหม
    return dateString; // ถ้าแปลงไม่ได้ให้คืนค่าเดิม
  }

  const thaiMonths = [ // อาเรย์ชื่อย่อเดือนทั้ง 12 เดือน
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
  ];

  const thaiYear = year < 2400 ? year + 543 : year; // ถ้าเป็นปี ค.ศ. บวก 543 เป็น พ.ศ.
  return `${day} ${thaiMonths[monthIndex]} ${thaiYear}`; // คืนค่าวันที่แบบไทย
};

// Component หลักของหน้ารายละเอียดการนัดหมาย
export default function AppointmentDetail({ navigation, route }) {
  // State เก็บข้อมูลในหน้าจอ
  const { appointmentId } = route.params || {}; // รับรหัสการนัดหมายที่ส่งมาจากหน้าก่อนหน้า
  const [detailData, setDetailData] = useState(null); // เก็บข้อมูลรายละเอียดการนัดหมายทั้งหมด
  const [loading, setLoading] = useState(true); // สถานะกำลังโหลดข้อมูล

  // ดึงข้อมูลรายละเอียดเมื่อเปิดหน้านี้
  useEffect(() => {
    fetchDetail(); // เรียกฟังก์ชันโหลดข้อมูลนัดหมาย
  }, []);

  // ฟังก์ชันดึงข้อมูลรายละเอียดการนัดหมายจาก API
  const fetchDetail = async () => {
    try {
      const response = await fetch(`${API_URL}/appointments/${appointmentId}`); // ยิง API ขอรายละเอียดนัดหมาย
      if (response.ok) { // เช็คว่าดึงข้อมูลสำเร็จ
        const data = await response.json(); // แปลงผลลัพธ์เป็น JSON

        let phone = data?.clinics?.phone || data?.clinics?.phone_number; // เช็คเบอร์โทรคลินิกในข้อมูลที่ได้มา
        if (!phone) { // ถ้ายังไม่มีเบอร์โทรคลินิก ให้ดึงข้อมูลคลินิกเพิ่มเติม
          const clinicId = data?.clinic_id || data?.clinics?.clinic_id || 2; // ดึงรหัสคลินิก
          try {
            const clinicRes = await fetch(`${API_URL}/clinics/${clinicId}`); // ยิง API ขอข้อมูลคลินิก
            if (clinicRes.ok) {
              const clinicData = await clinicRes.json(); // แปลงข้อมูลคลินิกเป็น JSON
              data.clinics = { // รวมข้อมูลคลินิกเพิ่มเติมเข้าไป
                ...(data.clinics || {}),
                ...clinicData
              };
            }
          } catch (err) {
            console.log('Error fetching extra clinic details:', err); // แสดง Error ใน Console
          }
        }

        setDetailData(data); // อัปเดตข้อมูลรายละเอียดลง State
      } else {
        Alert.alert('แจ้งเตือน', 'ไม่สามารถโหลดข้อมูลรายละเอียดได้'); // แจ้งเตือนเมื่อโหลดข้อมูลไม่สำเร็จ
      }
    } catch (error) {
      console.log('Error fetching detail:', error); // แสดง Error กรณีเชื่อมต่อไม่ได้
    } finally {
      setLoading(false); // ปิดตัวหมุนโหลดข้อมูล
    }
  };

  // ฟังก์ชันคำนวณเวลาเช็กอินหน้างาน (ก่อนเวลานัด 30 นาที)
  const getCheckInTime = (timeStr) => {
    if (!timeStr) return '-'; // ถ้าไม่มีข้อมูลเวลาให้คืนค่า -
    const parts = timeStr.split(':'); // แยกชั่วโมงกับนาที
    if (parts.length < 2) return timeStr; // ถ้ารูปแบบไม่ถูกต้องให้คืนค่าเดิม

    let hours = parseInt(parts[0], 10); // แปลงชั่วโมงเป็นตัวเลข
    let minutes = parseInt(parts[1], 10); // แปลงนาทีเป็นตัวเลข

    let date = new Date(); // สร้างออบเจกต์เวลาสำหรับคำนวณ
    date.setHours(hours, minutes, 0, 0); // ตั้งค่าชั่วโมงและนาทีตามเวลานัด
    date.setMinutes(date.getMinutes() - 30); // ลบออก 30 นาทีเพื่อหาเวลาเช็กอิน

    const h = String(date.getHours()).padStart(2, '0'); // จัดรูปแบบชั่วโมงให้มี 2 หลัก
    const m = String(date.getMinutes()).padStart(2, '0'); // จัดรูปแบบนาทีให้มี 2 หลัก
    return `${h}:${m}`; // คืนค่าเวลาเช็กอิน
  };

  // ฟังก์ชันกดโทรติดต่อคลินิก
  const handleContactClinic = () => {
    const phone = detailData?.clinics?.phone || detailData?.clinics?.phone_number || detailData?.clinic?.phone || detailData?.phone; // ดึงเบอร์โทรคลินิก
    if (!phone) { // เช็คว่ามีเบอร์โทรหรือไม่
      Alert.alert('แจ้งเตือน', 'ยังไม่ได้ระบุหมายเลขโทรศัพท์ติดต่อของคลินิก'); // แจ้งเตือนถ้าไม่มีเบอร์
      return;
    }
    Alert.alert( // แสดงหน้าต่างยืนยันก่อนโทรออก
      'ติดต่อคลินิก',
      `ต้องการโทรติดต่อเจ้าหน้าที่คลินิก\nเบอร์โทรศัพท์: ${phone}`,
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'โทรออก',
          onPress: () => Linking.openURL(`tel:${phone}`) // เปิดแอปโทรศัพท์เพื่อโทรออก
        }
      ]
    );
  };

  // แสดงหน้าโหลดข้อมูลถ้ายังดึงข้อมูลไม่เสร็จ
  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#2C4A6F" />
        <Text style={{ marginTop: 10, color: '#64748B', fontSize: 13 }}>กำลังโหลดข้อมูล...</Text>
      </View>
    );
  }

  // ฟังก์ชันกำหนดข้อความ สี และไอคอนตามสถานะการนัดหมาย
  const getStatusInfo = (status) => {
    switch (status) {
      case 'confirmed': return { label: 'นัดหมายแล้ว (รอเข้ารับบริการ)', color: '#2C4A6F', bgColor: '#EBF3FA', icon: 'calendar' };
      case 'completed': return { label: 'ดำเนินการสำเร็จ (ประวัติการรักษา)', color: '#059669', bgColor: '#ECFDF5', icon: 'check-circle' };
      case 'cancelled': return { label: 'ยกเลิกการนัดหมายแล้ว', color: '#DC2626', bgColor: '#FEF2F2', icon: 'x-circle' };
      default: return { label: 'รอยืนยันจากทางคลินิก', color: '#D97706', bgColor: '#FFFBEB', icon: 'clock' };
    }
  };

  // ฟังก์ชันแปลประเภทการนัดหมายเป็นภาษาไทย
  const translateType = (type) => {
    switch (type) {
      case 'Walk-in': return 'เข้ารับบริการหน้าคลินิก (Walk-in)';
      case 'Follow-up': return 'นัดติดตามอาการ';
      case 'Appointment': return 'นัดหมายผ่านแอป';
      case 'Surgery / Procedure': return 'ผ่าตัด / หัตถการ';
      case 'Treatment / Wound Care': return 'รักษา / ทำแผล';
      default: return type || 'นัดหมายทั่วไป';
    }
  };

  // ฟังก์ชันแปลชื่อบริการเป็นภาษาไทย
  const translateTitle = (title) => {
    switch (title) {
      case 'Health Checkup': return 'ตรวจสุขภาพประจำปี';
      case 'Vaccination': return 'ฉีดวัคซีน';
      case 'Sick Visit / Consultation': return 'ตรวจรักษาอาการป่วย';
      case 'Spay / Neuter': return 'ทำหมัน';
      case 'Grooming': return 'อาบน้ำตัดขน';
      default: return title || 'นัดหมายทั่วไป';
    }
  };

  const isCompleted = detailData?.status === 'completed'; // เช็คว่านัดหมายเสร็จสิ้นแล้วหรือยัง
  const statusInfo = getStatusInfo(detailData?.status); // ดึงข้อมูลการแสดงผลของสถานะปัจจุบัน
  const checkInTime = getCheckInTime(detailData?.appointment_time); // คำนวณเวลาเช็กอินหน้างาน

  // จัดรูปแบบชื่อสัตวแพทย์ผู้ตรวจ
  const vetName = detailData?.vets?.first_name
    ? `${detailData.vets.first_name} ${detailData.vets.last_name || ''}`.trim()
    : 'ไม่ระบุสัตวแพทย์';

  // จัดรูปแบบชื่อเจ้าหน้าที่คลินิกผู้บันทึกข้อมูล
  const staffName = detailData?.clinic_staff?.first_name
    ? `${detailData.clinic_staff.first_name} ${detailData.clinic_staff.last_name || ''}`.trim()
    : 'เจ้าหน้าที่คลินิก';

  // ส่วนของ UI
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* แถบ Header ด้านบน */}
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
          <Feather name="arrow-left" size={22} color="#FFF" />
        </Pressable>
        <Text style={styles.headerTitle}>{isCompleted ? 'ประวัติการรักษา' : 'รายละเอียดการนัดหมาย'}</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={styles.contentContainer} showsVerticalScrollIndicator={false}>
        {/* แถบป้ายแสดงสถานะการนัดหมาย */}
        <View style={[styles.statusBanner, { backgroundColor: statusInfo.bgColor, borderColor: statusInfo.color }]}>
          <Feather name={statusInfo.icon} size={18} color={statusInfo.color} style={{ marginRight: 8 }} />
          <Text style={[styles.statusBannerText, { color: statusInfo.color }]}>{statusInfo.label}</Text>
        </View>

        {/* การ์ดเปรียบเทียบเวลาเช็กอินและเวลานัดตรวจ */}
        {!isCompleted && detailData?.status !== 'cancelled' && (
          <View style={styles.timeHighlightCard}>
            <View style={styles.timeRowContainer}>
              <View style={styles.timeBox}>
                <Text style={styles.timeSubLabel}>เวลาเช็กอินหน้างาน</Text>
                <Text style={styles.checkInTimeText}>{checkInTime} น.</Text>
                <Text style={styles.timeNote}>(กรุณามาถึงก่อนเวลานี้)</Text>
              </View>

              <View style={styles.timeDivider} />

              <View style={styles.timeBox}>
                <Text style={styles.timeSubLabel}>เวลานัดตรวจสัตวแพทย์</Text>
                <Text style={styles.apptTimeText}>{detailData?.appointment_time?.substring(0, 5)} น.</Text>
                <Text style={styles.timeNote}>(เริ่มการตรวจรักษา)</Text>
              </View>
            </View>
          </View>
        )}

        {/* แจ้งเตือนกรณีคลินิกมีการเลื่อนวันหรือเวลานัดหมาย */}
        {detailData?.status !== 'cancelled' && detailData?.status_detail ? (
          <View style={styles.rescheduleCard}>
            <View style={styles.rescheduleTitleRow}>
              <Feather name="edit-3" size={16} color="#B45309" style={{ marginRight: 8 }} />
              <Text style={styles.rescheduleTitle}>การเปลี่ยนแปลงวัน/เวลานัดหมาย</Text>
            </View>
            <Text style={styles.rescheduleText}>{detailData.status_detail}</Text>
          </View>
        ) : null}

        {/* การ์ดข้อมูลทั่วไป */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleContainer}>
            <Feather name="file-text" size={16} color="#2C4A6F" style={styles.sectionIcon} />
            <Text style={styles.sectionTitle}>ข้อมูลทั่วไป</Text>
          </View>

          <View style={styles.rowItem}>
            <Text style={styles.label}>ชื่อสถานพยาบาล</Text>
            <Text style={styles.valueHighlight}>{detailData?.clinics?.clinic_name || 'คลินิกรักษาสัตว์'}</Text>
          </View>

          <View style={styles.rowItem}>
            <Text style={styles.label}>สัตว์เลี้ยง</Text>
            <Text style={styles.value}>{detailData?.pets?.pet_name || 'ไม่ระบุ'}</Text>
          </View>

          <View style={styles.rowItem}>
            <Text style={styles.label}>{isCompleted ? 'วันที่เข้ารับบริการ' : 'วันที่นัดหมาย'}</Text>
            <View style={styles.valueWithIcon}>
              <Feather name="calendar" size={13} color="#64748B" style={{ marginRight: 6 }} />
              <Text style={styles.valueTextBold}>{formatThaiDate(detailData?.appointment_date)}</Text>
            </View>
          </View>
        </View>

        {/* การ์ดรายละเอียดการรักษา */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleContainer}>
            <Feather name={isCompleted ? "clipboard" : "activity"} size={16} color="#2C4A6F" style={styles.sectionIcon} />
            <Text style={styles.sectionTitle}>{isCompleted ? 'สรุปประวัติการรักษา' : 'รายละเอียดการรักษา'}</Text>
          </View>

          <View style={styles.rowItem}>
            <Text style={styles.label}>ประเภท</Text>
            <Text style={styles.value}>{translateType(detailData?.type)}</Text>
          </View>

          <View style={styles.rowItem}>
            <Text style={styles.label}>บริการ</Text>
            <Text style={styles.value}>{translateTitle(detailData?.title)}</Text>
          </View>

          <View style={styles.rowItemCol}>
            <Text style={styles.label}>รายละเอียดเพิ่มเติม</Text>
            <View style={styles.detailBox}>
              <Text style={styles.detailText}>{detailData?.detail || 'ไม่มีข้อมูลเพิ่มเติม'}</Text>
            </View>
          </View>
        </View>

        {/* ส่วนแสดงบุคลากรผู้ดูแล (พร้อมรูปโปรไฟล์วงกลมขนาด 40px) */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleContainer}>
            <Feather name="users" size={16} color="#2C4A6F" style={styles.sectionIcon} />
            <Text style={styles.sectionTitle}>ผู้รับผิดชอบเคส</Text>
          </View>

          {/* สัตวแพทย์ */}
          <View style={styles.personRow}>
            <View style={styles.avatarCircle}>
              {detailData?.vets?.profile_image_url ? (
                <Image source={{ uri: detailData.vets.profile_image_url }} style={styles.avatarImage} />
              ) : (
                <Feather name="user" size={18} color="#0056D2" />
              )}
            </View>
            <View style={styles.personInfo}>
              <Text style={styles.personRoleLabel}>สัตวแพทย์ผู้ตรวจ</Text>
              <Text style={styles.personNameText}>{vetName}</Text>
            </View>
          </View>

          <View style={styles.personDivider} />

          {/* เจ้าหน้าที่จัดการนัดหมาย */}
          <View style={styles.personRow}>
            <View style={[styles.avatarCircle, { backgroundColor: '#F1F5F9' }]}>
              {detailData?.clinic_staff?.profile_image_url ? (
                <Image source={{ uri: detailData.clinic_staff.profile_image_url }} style={styles.avatarImage} />
              ) : (
                <Feather name="user-check" size={18} color="#64748B" />
              )}
            </View>
            <View style={styles.personInfo}>
              <Text style={styles.personRoleLabel}>เจ้าหน้าที่ผู้บันทึกข้อมูล</Text>
              <Text style={styles.personNameText}>{staffName}</Text>
            </View>
          </View>
        </View>

        {/* การ์ดคำแนะนำในวันเข้ารับบริการ */}
        {!isCompleted && detailData?.status !== 'cancelled' && (
          <View style={styles.guidanceCard}>
            <View style={styles.guidanceTitleRow}>
              <Feather name="info" size={15} color="#0284C7" style={{ marginRight: 6 }} />
              <Text style={styles.guidanceTitle}>คำแนะนำในวันเข้ารับบริการ</Text>
            </View>
            <Text style={styles.guidanceText}>
              1. โปรดมาถึงคลินิกเพื่อลงทะเบียนชั่งน้ำหนักและวัดไข้ก่อนเวลาตรวจอย่างน้อย 30 นาที{"\n"}
              2. หากมาถึงหลังเวลานัด คลินิกขออนุญาตจัดคิวการรักษาเป็นรูปแบบ Walk-in ตามลำดับหน้างาน{"\n"}
              3. หากติดภารกิจด่วน หรือต้องการสอบถามเพิ่มเติม สามารถกดปุ่มติดต่อคลินิกด้านล่าง
            </Text>
          </View>
        )}

        {/* การ์ดแสดงเหตุผลการยกเลิกนัดหมาย */}
        {detailData?.status === 'cancelled' && (
          <View style={styles.cancelSectionCard}>
            <View style={styles.cancelSectionTitleContainer}>
              <Feather name="alert-triangle" size={16} color="#DC2626" style={styles.sectionIcon} />
              <Text style={styles.cancelSectionTitle}>ข้อมูลการยกเลิก</Text>
            </View>
            <View style={styles.cancelReasonBox}>
              <Text style={styles.cancelReasonLabel}>เหตุผลที่ยกเลิก:</Text>
              <Text style={styles.cancelReasonText}>
                {detailData?.status_detail || 'ไม่ได้ระบุเหตุผล'}
              </Text>
            </View>
          </View>
        )}

        {/* ปุ่มติดต่อคลินิกด้านล่างสุด */}
        {!isCompleted && detailData?.status !== 'cancelled' && (
          <TouchableOpacity style={styles.contactBtn} onPress={handleContactClinic} activeOpacity={0.85}>
            <Feather name="phone-call" size={16} color="#2C4A6F" style={{ marginRight: 8 }} />
            <Text style={styles.contactBtnText}>สอบถามข้อมูล / ติดต่อคลินิก</Text>
          </TouchableOpacity>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F8FB' }, // พื้นหลังหลัก
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F4F8FB' }, // จัดตัวหมุนกลางจอ

  header: { backgroundColor: '#20435C', paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, // แถบส่วนหัว
  backButton: { padding: 4 }, // พื้นที่กดปุ่มย้อนกลับ
  headerTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold' }, // ตัวอักษรหัวข้อ
  contentContainer: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 30 }, // ขอบรอบเนื้อหา ScrollView

  statusBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, marginBottom: 12, borderWidth: 1 }, // แถบสถานะด้านบน
  statusBannerText: { fontSize: 14, fontWeight: 'bold' }, // ข้อความในแถบสถานะ

  timeHighlightCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#BAE6FD', shadowColor: '#0284C7', shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 }, // การ์ดเปรียบเทียบเวลา
  timeRowContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' }, // จัดกล่องเวลา 2 ฝั่ง
  timeBox: { alignItems: 'center', flex: 1 }, // กล่องเวลาแต่ละฝั่ง
  timeSubLabel: { fontSize: 11, color: '#64748B', fontWeight: '500', marginBottom: 4 }, // หัวข้อย่อยเวลา
  checkInTimeText: { fontSize: 22, fontWeight: 'bold', color: '#0369A1' }, // ตัวเลขเวลาเช็กอิน
  apptTimeText: { fontSize: 22, fontWeight: 'bold', color: '#1E293B' }, // ตัวเลขเวลานัดตรวจ
  timeNote: { fontSize: 10, color: '#94A3B8', marginTop: 2 }, // หมายเหตุใต้เวลา
  timeDivider: { width: 1, height: '70%', backgroundColor: '#E2E8F0' }, // เส้นคั่นกลางระหว่างเวลา

  rescheduleCard: { backgroundColor: '#FFFBEB', borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#FCD34D' }, // การ์ดแจ้งเตือนเลื่อนนัด
  rescheduleTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 }, // แถวหัวข้อเลื่อนนัด
  rescheduleTitle: { fontSize: 13, fontWeight: 'bold', color: '#B45309' }, // ตัวอักษรหัวข้อเลื่อนนัด
  rescheduleText: { fontSize: 13, color: '#92400E', lineHeight: 19, fontWeight: '500' }, // รายละเอียดเลื่อนนัด

  sectionCard: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E2EBF2' }, // การ์ดข้อมูลแต่ละหมวด
  sectionTitleContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', paddingBottom: 8 }, // แถวหัวข้อการ์ด
  sectionIcon: { marginRight: 8 }, // ระยะห่างไอคอนหัวข้อ
  sectionTitle: { fontSize: 14, fontWeight: 'bold', color: '#1E3A5F' }, // ตัวอักษรหัวข้อการ์ด

  rowItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 }, // แถวข้อมูลซ้าย-ขวา
  rowItemCol: { flexDirection: 'column', alignItems: 'flex-start', paddingVertical: 6 }, // แถวข้อมูลแนวตั้ง

  label: { fontSize: 13, color: '#64748B', flex: 1 }, // ป้ายชื่อหัวข้อฝั่งซ้าย
  value: { fontSize: 13, color: '#1E293B', fontWeight: '600', flex: 1.5, textAlign: 'right' }, // ค่าข้อมูลฝั่งขวา
  valueHighlight: { fontSize: 13, color: '#1E3A5F', fontWeight: 'bold', flex: 1.5, textAlign: 'right' }, // ค่าข้อมูลเน้นตัวหนา

  valueWithIcon: { flexDirection: 'row', alignItems: 'center', flex: 1.5, justifyContent: 'flex-end' }, // กล่องค่าข้อมูลพร้อมไอคอน
  valueTextBold: { fontSize: 13, color: '#1E293B', fontWeight: 'bold' }, // ตัวอักษรวันที่ตัวหนา

  detailBox: { backgroundColor: '#F8FAFC', width: '100%', padding: 12, borderRadius: 10, marginTop: 6, borderWidth: 1, borderColor: '#F1F5F9' }, // กล่องข้อความรายละเอียดเพิ่มเติม
  detailText: { fontSize: 13, color: '#334155', lineHeight: 18 }, // ตัวอักษรรายละเอียดเพิ่มเติม

  // สไตล์วงกลมและข้อมูลโปรไฟล์บุคลากร (Avatar Size: 40x40 px)
  personRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 }, // แถวข้อมูลบุคลากร
  avatarCircle: {
    width: 40, // ความกว้างวงกลม
    height: 40, // ความสูงวงกลม
    borderRadius: 20, // มุมโค้งวงกลม
    backgroundColor: '#EBF3FA', // พื้นหลังสีฟ้าอ่อน
    justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
    alignItems: 'center', // จัดกึ่งกลางแนวนอน
    marginRight: 12, // ระยะห่างด้านขวา
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#E2E8F0', // สีขอบ
    overflow: 'hidden' // ตัดส่วนเกินรูปภาพ
  },
  avatarImage: { width: '100%', height: '100%' }, // รูปโปรไฟล์เต็มกรอบ
  personInfo: { flex: 1 }, // กล่องชื่อและตำแหน่ง
  personRoleLabel: { fontSize: 11, color: '#64748B', fontWeight: '500' }, // ตำแหน่งบุคลากร
  personNameText: { fontSize: 13, color: '#1E293B', fontWeight: 'bold', marginTop: 1 }, // ชื่อบุคลากร
  personDivider: { height: 1, backgroundColor: '#F8FAFC', marginVertical: 10 }, // เส้นคั่นระหว่างบุคลากร

  guidanceCard: { backgroundColor: '#F0F9FF', borderRadius: 16, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: '#BAE6FD' }, // การ์ดคำแนะนำ
  guidanceTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 }, // แถวหัวข้อคำแนะนำ
  guidanceTitle: { fontSize: 13, fontWeight: 'bold', color: '#0369A1' }, // หัวข้อคำแนะนำ
  guidanceText: { fontSize: 12, color: '#0C4A6E', lineHeight: 19 }, // เนื้อหาคำแนะนำ

  cancelSectionCard: { backgroundColor: '#FEF2F2', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#FEE2E2' }, // การ์ดแจ้งเหตุผลยกเลิก
  cancelSectionTitleContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, borderBottomWidth: 1, borderBottomColor: '#FEE2E2', paddingBottom: 6 }, // แถวหัวข้อการยกเลิก
  cancelSectionTitle: { fontSize: 14, fontWeight: 'bold', color: '#DC2626' }, // หัวข้อการยกเลิกสีแดง
  cancelReasonBox: { marginTop: 4 }, // กล่องเหตุผลยกเลิก
  cancelReasonLabel: { fontSize: 12, color: '#991B1B', fontWeight: '600', marginBottom: 4 }, // ป้ายเหตุผลยกเลิก
  cancelReasonText: { fontSize: 13, color: '#991B1B', lineHeight: 18 }, // ข้อความเหตุผลยกเลิก

  contactBtn: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#2C4A6F', borderRadius: 12, height: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 4 }, // ปุ่มติดต่อคลินิก
  contactBtnText: { color: '#2C4A6F', fontSize: 14, fontWeight: 'bold' } // ตัวอักษรปุ่มติดต่อคลินิก
});