import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, Pressable, ActivityIndicator, Alert, Linking, TouchableOpacity, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { API_URL } from '../../config';

// ฟังก์ชันแปลงวันที่เป็นรูปแบบไทย
const formatThaiDate = (dateString) => {
  if (!dateString) return '-';
  const datePart = String(dateString).split('T')[0].split(' ')[0];
  const parts = datePart.split('-');
  if (parts.length !== 3) return dateString;

  const year = parseInt(parts[0], 10);
  const monthIndex = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);

  if (isNaN(year) || isNaN(monthIndex) || isNaN(day) || monthIndex < 0 || monthIndex > 11) {
    return dateString;
  }

  const thaiMonths = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
  ];

  const thaiYear = year < 2400 ? year + 543 : year;
  return `${day} ${thaiMonths[monthIndex]} ${thaiYear}`;
};

export default function AppointmentDetail({ navigation, route }) {
  const { appointmentId } = route.params || {};
  const [detailData, setDetailData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submittingAction, setSubmittingAction] = useState(false);

  useEffect(() => {
    fetchDetail();
  }, []);

  const fetchDetail = async () => {
    try {
      const response = await fetch(`${API_URL}/appointments/${appointmentId}`);
      if (response.ok) {
        const data = await response.json();

        let phone = data?.clinics?.phone || data?.clinics?.phone_number;
        if (!phone) {
          const clinicId = data?.clinic_id || data?.clinics?.clinic_id || 2;
          try {
            const clinicRes = await fetch(`${API_URL}/clinics/${clinicId}`);
            if (clinicRes.ok) {
              const clinicData = await clinicRes.json();
              data.clinics = {
                ...(data.clinics || {}),
                ...clinicData
              };
            }
          } catch (err) {
            console.log('Error fetching extra clinic details:', err);
          }
        }

        setDetailData(data);
      } else {
        Alert.alert('แจ้งเตือน', 'ไม่สามารถโหลดข้อมูลรายละเอียดได้');
      }
    } catch (error) {
      console.log('Error fetching detail:', error);
    } finally {
      setLoading(false);
    }
  };

  // เช็กว่าคลินิกมีการเปลี่ยนวัน/เวลา และรอเจ้าของตัดสินใจอยู่หรือไม่
  const isWaitingOwnerConfirm = (() => {
    if (!detailData) return false;
    const isActiveStatus = detailData.status === 'pending' || detailData.status === 'confirmed';
    const detail = String(detailData.status_detail || '').trim();
    return isActiveStatus && detail.length > 0 && !detail.endsWith('(เจ้าของยืนยันเวลาใหม่แล้ว)');
  })();

  // ฟังก์ชันกดยอมรับวัน/เวลาใหม่ที่คลินิกเปลี่ยนให้
  const handleAcceptReschedule = () => {
    Alert.alert(
      'ยืนยันเวลานัดหมายใหม่',
      `ต้องการยืนยันเข้ารับบริการในวันที่ ${formatThaiDate(detailData?.appointment_date)} เวลา ${detailData?.appointment_time?.substring(0, 5)} น. ใช่หรือไม่?`,
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'ยืนยันเวลานี้',
          onPress: async () => {
            try {
              setSubmittingAction(true);
              const response = await fetch(`${API_URL}/appointments/confirm-reschedule/${appointmentId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' }
              });

              if (response.ok) {
                Alert.alert('สำเร็จ', 'ยืนยันวันและเวลานัดหมายใหม่เรียบร้อยแล้ว');
                fetchDetail(); // โหลดข้อมูลใหม่เพื่ออัปเดตสถานะเป็น confirmed
              } else {
                const err = await response.json();
                Alert.alert('ผิดพลาด', err.message || 'ไม่สามารถยืนยันเวลานัดหมายได้');
              }
            } catch (error) {
              Alert.alert('Error', 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
            } finally {
              setSubmittingAction(false);
            }
          }
        }
      ]
    );
  };

  // ฟังก์ชันกดปฏิเสธเวลาใหม่ (ใช้ Route ยกเลิกเดิมของระบบ)
  const handleDeclineReschedule = () => {
    Alert.alert(
      'ไม่สะดวกตามเวลาใหม่',
      'หากไม่สะดวกตามวันและเวลาใหม่นี้ ระบบจะยกเลิกนัดหมายเดิม เพื่อให้คุณสามารถกดจองวัน/เวลาอื่นที่สะดวกได้ใหม่ ยืนยันหรือไม่?',
      [
        { text: 'ปิด', style: 'cancel' },
        {
          text: 'ไม่สะดวก / ยกเลิกนัด',
          style: 'destructive',
          onPress: async () => {
            try {
              setSubmittingAction(true);
              const response = await fetch(`${API_URL}/appointments/cancel/${appointmentId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  status_detail: 'เจ้าของสัตว์เลี้ยงไม่สะดวกตามวัน/เวลาที่คลินิกขอเลื่อน'
                })
              });

              if (response.ok) {
                Alert.alert('ยกเลิกนัดหมายแล้ว', 'คุณสามารถกดนัดหมายวันและเวลาใหม่ที่สะดวกได้');
                fetchDetail(); // โหลดข้อมูลใหม่เพื่ออัปเดตสถานะเป็น cancelled
              } else {
                const err = await response.json();
                Alert.alert('ผิดพลาด', err.message || 'ไม่สามารถยกเลิกนัดหมายได้');
              }
            } catch (error) {
              Alert.alert('Error', 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
            } finally {
              setSubmittingAction(false);
            }
          }
        }
      ]
    );
  };

  const getCheckInTime = (timeStr) => {
    if (!timeStr) return '-';
    const parts = timeStr.split(':');
    if (parts.length < 2) return timeStr;

    let hours = parseInt(parts[0], 10);
    let minutes = parseInt(parts[1], 10);

    let date = new Date();
    date.setHours(hours, minutes, 0, 0);
    date.setMinutes(date.getMinutes() - 30);

    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  };

  const handleContactClinic = () => {
    const phone = detailData?.clinics?.phone || detailData?.clinics?.phone_number || detailData?.clinic?.phone || detailData?.phone;
    if (!phone) {
      Alert.alert('แจ้งเตือน', 'ยังไม่ได้ระบุหมายเลขโทรศัพท์ติดต่อของคลินิก');
      return;
    }
    Alert.alert(
      'ติดต่อคลินิก',
      `ต้องการโทรติดต่อเจ้าหน้าที่คลินิก\nเบอร์โทรศัพท์: ${phone}`,
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'โทรออก',
          onPress: () => Linking.openURL(`tel:${phone}`)
        }
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#2C4A6F" />
        <Text style={{ marginTop: 10, color: '#64748B', fontSize: 13 }}>กำลังโหลดข้อมูล...</Text>
      </View>
    );
  }

  const getStatusInfo = () => {
    if (isWaitingOwnerConfirm) {
      return { label: 'คลินิกขอเลื่อนเวลา (รอการตัดสินใจของคุณ)', color: '#7C3AED', bgColor: '#F5F3FF', icon: 'alert-circle' };
    }
    switch (detailData?.status) {
      case 'confirmed': return { label: 'นัดหมายแล้ว (รอเข้ารับบริการ)', color: '#2C4A6F', bgColor: '#EBF3FA', icon: 'calendar' };
      case 'completed': return { label: 'ดำเนินการสำเร็จ (ประวัติการรักษา)', color: '#059669', bgColor: '#ECFDF5', icon: 'check-circle' };
      case 'cancelled': return { label: 'ยกเลิกการนัดหมายแล้ว', color: '#DC2626', bgColor: '#FEF2F2', icon: 'x-circle' };
      default: return { label: 'รอยืนยันจากทางคลินิก', color: '#D97706', bgColor: '#FFFBEB', icon: 'clock' };
    }
  };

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

  const isCompleted = detailData?.status === 'completed';
  const statusInfo = getStatusInfo();
  const checkInTime = getCheckInTime(detailData?.appointment_time);

  const vetName = detailData?.vets?.first_name
    ? `${detailData.vets.first_name} ${detailData.vets.last_name || ''}`.trim()
    : 'ไม่ระบุสัตวแพทย์';

  const staffName = detailData?.clinic_staff?.first_name
    ? `${detailData.clinic_staff.first_name} ${detailData.clinic_staff.last_name || ''}`.trim()
    : 'เจ้าหน้าที่คลินิก';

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

        {/* กล่องให้เจ้าของตัดสินใจเมื่อคลินิกเปลี่ยนวัน/เวลานัดหมาย */}
        {isWaitingOwnerConfirm && (
          <View style={styles.decisionCard}>
            <View style={styles.decisionHeaderRow}>
              <Feather name="calendar" size={17} color="#6D28D9" style={{ marginRight: 8 }} />
              <Text style={styles.decisionTitle}>คลินิกเปลี่ยนแปลงวัน/เวลานัดหมาย</Text>
            </View>

            <Text style={styles.decisionNewTime}>
              เวลาใหม่: {formatThaiDate(detailData?.appointment_date)} เวลา {detailData?.appointment_time?.substring(0, 5)} น.
            </Text>

            <View style={styles.decisionReasonBox}>
              <Text style={styles.decisionReasonText}>
                รายละเอียดจากคลินิก: {detailData?.status_detail}
              </Text>
            </View>

            <Text style={styles.decisionHint}>
              กรุณากดยืนยันหากคุณสะดวกเข้ารับบริการตามเวลาใหม่ หรือกดไม่สะดวกเพื่อยกเลิกและเลือกจองเวลาอื่น
            </Text>

            {submittingAction ? (
              <ActivityIndicator color="#6D28D9" style={{ marginVertical: 10 }} />
            ) : (
              <View style={styles.decisionBtnRow}>
                <TouchableOpacity
                  style={styles.declineBtn}
                  onPress={handleDeclineReschedule}
                  activeOpacity={0.85}
                >
                  <Feather name="x" size={15} color="#DC2626" style={{ marginRight: 5 }} />
                  <Text style={styles.declineBtnText}>ไม่สะดวก / ยกเลิก</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.acceptBtn}
                  onPress={handleAcceptReschedule}
                  activeOpacity={0.85}
                >
                  <Feather name="check" size={15} color="#FFF" style={{ marginRight: 5 }} />
                  <Text style={styles.acceptBtnText}>ยืนยันเวลาใหม่</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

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

        {/* แจ้งเตือนประวัติการเลื่อนวัน/เวลา (แสดงหลังเจ้าของกดยืนยันแล้ว) */}
        {!isWaitingOwnerConfirm && detailData?.status !== 'cancelled' && detailData?.status_detail ? (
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

        {/* ส่วนแสดงบุคลากรผู้ดูแล */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleContainer}>
            <Feather name="users" size={16} color="#2C4A6F" style={styles.sectionIcon} />
            <Text style={styles.sectionTitle}>ผู้รับผิดชอบเคส</Text>
          </View>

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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F8FB' },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F4F8FB' },

  header: { backgroundColor: '#20435C', paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backButton: { padding: 4 },
  headerTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
  contentContainer: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 30 },

  statusBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, marginBottom: 12, borderWidth: 1 },
  statusBannerText: { fontSize: 14, fontWeight: 'bold' },

  // สไตล์การ์ดตัดสินใจเมื่อคลินิกเปลี่ยนวัน/เวลานัดหมาย
  decisionCard: { backgroundColor: '#F5F3FF', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1.5, borderColor: '#C4B5FD' },
  decisionHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  decisionTitle: { fontSize: 14, fontWeight: 'bold', color: '#5B21B6' },
  decisionNewTime: { fontSize: 15, fontWeight: 'bold', color: '#4C1D95', marginBottom: 8 },
  decisionReasonBox: { backgroundColor: '#FFFFFF', padding: 10, borderRadius: 10, marginBottom: 8, borderWidth: 1, borderColor: '#DDD6FE' },
  decisionReasonText: { fontSize: 13, color: '#5B21B6', lineHeight: 18 },
  decisionHint: { fontSize: 12, color: '#6D28D9', lineHeight: 17, marginBottom: 12 },
  decisionBtnRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  declineBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF', borderWidth: 1, borderColor: '#FCA5A5', paddingVertical: 11, borderRadius: 10 },
  declineBtnText: { color: '#DC2626', fontSize: 13, fontWeight: 'bold' },
  acceptBtn: { flex: 1.2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#6D28D9', paddingVertical: 11, borderRadius: 10 },
  acceptBtnText: { color: '#FFF', fontSize: 13, fontWeight: 'bold' },

  timeHighlightCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#BAE6FD', shadowColor: '#0284C7', shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 },
  timeRowContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  timeBox: { alignItems: 'center', flex: 1 },
  timeSubLabel: { fontSize: 11, color: '#64748B', fontWeight: '500', marginBottom: 4 },
  checkInTimeText: { fontSize: 22, fontWeight: 'bold', color: '#0369A1' },
  apptTimeText: { fontSize: 22, fontWeight: 'bold', color: '#1E293B' },
  timeNote: { fontSize: 10, color: '#94A3B8', marginTop: 2 },
  timeDivider: { width: 1, height: '70%', backgroundColor: '#E2E8F0' },

  rescheduleCard: { backgroundColor: '#FFFBEB', borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#FCD34D' },
  rescheduleTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  rescheduleTitle: { fontSize: 13, fontWeight: 'bold', color: '#B45309' },
  rescheduleText: { fontSize: 13, color: '#92400E', lineHeight: 19, fontWeight: '500' },

  sectionCard: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E2EBF2' },
  sectionTitleContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', paddingBottom: 8 },
  sectionIcon: { marginRight: 8 },
  sectionTitle: { fontSize: 14, fontWeight: 'bold', color: '#1E3A5F' },

  rowItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  rowItemCol: { flexDirection: 'column', alignItems: 'flex-start', paddingVertical: 6 },

  label: { fontSize: 13, color: '#64748B', flex: 1 },
  value: { fontSize: 13, color: '#1E293B', fontWeight: '600', flex: 1.5, textAlign: 'right' },
  valueHighlight: { fontSize: 13, color: '#1E3A5F', fontWeight: 'bold', flex: 1.5, textAlign: 'right' },

  valueWithIcon: { flexDirection: 'row', alignItems: 'center', flex: 1.5, justifyContent: 'flex-end' },
  valueTextBold: { fontSize: 13, color: '#1E293B', fontWeight: 'bold' },

  detailBox: { backgroundColor: '#F8FAFC', width: '100%', padding: 12, borderRadius: 10, marginTop: 6, borderWidth: 1, borderColor: '#F1F5F9' },
  detailText: { fontSize: 13, color: '#334155', lineHeight: 18 },

  personRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EBF3FA',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden'
  },
  avatarImage: { width: '100%', height: '100%' },
  personInfo: { flex: 1 },
  personRoleLabel: { fontSize: 11, color: '#64748B', fontWeight: '500' },
  personNameText: { fontSize: 13, color: '#1E293B', fontWeight: 'bold', marginTop: 1 },
  personDivider: { height: 1, backgroundColor: '#F8FAFC', marginVertical: 10 },

  guidanceCard: { backgroundColor: '#F0F9FF', borderRadius: 16, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: '#BAE6FD' },
  guidanceTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  guidanceTitle: { fontSize: 13, fontWeight: 'bold', color: '#0369A1' },
  guidanceText: { fontSize: 12, color: '#0C4A6E', lineHeight: 19 },

  cancelSectionCard: { backgroundColor: '#FEF2F2', borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#FEE2E2' },
  cancelSectionTitleContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, borderBottomWidth: 1, borderBottomColor: '#FEE2E2', paddingBottom: 6 },
  cancelSectionTitle: { fontSize: 14, fontWeight: 'bold', color: '#DC2626' },
  cancelReasonBox: { marginTop: 4 },
  cancelReasonLabel: { fontSize: 12, color: '#991B1B', fontWeight: '600', marginBottom: 4 },
  cancelReasonText: { fontSize: 13, color: '#991B1B', lineHeight: 18 },

  contactBtn: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#2C4A6F', borderRadius: 12, height: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  contactBtnText: { color: '#2C4A6F', fontSize: 14, fontWeight: 'bold' }
});