import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, FlatList, RefreshControl, ScrollView } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';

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

// Component แสดงรายการประวัติการนัดหมายและตัวกรอง
export default function AppointmentHistoryTab({
  history,
  selectedFilter,
  setSelectedFilter,
  refreshing,
  onRefresh,
  onViewDetail
}) {
  // State เก็บตัวกรองสัตว์เลี้ยงและการเรียงลำดับวันที่
  const [selectedPetId, setSelectedPetId] = useState('all'); // เก็บ ID สัตว์เลี้ยงที่เลือกกรอง ('all' คือทั้งหมด)
  const [dateOrder, setDateOrder] = useState('desc'); // เก็บรูปแบบการเรียงวันที่ ('desc' ล่าสุด, 'asc' เก่าสุด)

  // ฟังก์ชันเช็กว่าคลินิกมีการขอเลื่อนวัน/เวลา และรอเจ้าของตัดสินใจอยู่หรือไม่
  const isWaitingOwnerConfirm = (item) => {
    const isActiveStatus = item?.status === 'pending' || item?.status === 'confirmed';
    const detail = String(item?.status_detail || '').trim();
    return isActiveStatus && detail.length > 0 && !detail.endsWith('(เจ้าของยืนยันเวลาใหม่แล้ว)');
  };

  // ฟังก์ชันแปลประเภทการนัดหมายเป็นภาษาไทย
  const translateType = (type) => {
    switch (type) {
      case 'Walk-in': return 'เข้ารับบริการหน้าคลินิก (Walk-in)';
      case 'Follow-up': return 'นัดติดตามอาการ (Follow-up)';
      case 'Appointment': return 'นัดหมายผ่านแอปพลิเคชัน (Appointment)';
      case 'Surgery / Procedure': return 'ผ่าตัด / หัตถการ (Surgery / Procedure)';
      case 'Treatment / Wound Care': return 'รักษา / ทำแผล (Treatment / Wound Care)';
      default: return type ? `${type}` : 'นัดหมายทั่วไป (Appointment)';
    }
  };

  // ฟังก์ชันแปลชื่อบริการเป็นภาษาไทย
  const translateTitle = (title) => {
    switch (title) {
      case 'Health Checkup': return 'ตรวจสุขภาพประจำปี (Health Checkup)';
      case 'Vaccination': return 'ฉีดวัคซีน (Vaccination)';
      case 'Sick Visit / Consultation': return 'ตรวจรักษาอาการป่วย (Sick Visit / Consultation)';
      case 'Spay / Neuter': return 'ทำหมัน (Spay / Neuter)';
      case 'Grooming / Boarding': return 'อาบน้ำตัดขน / ฝากเลี้ยง (Grooming / Boarding)';
      default: return title ? `${title}` : 'ตรวจสุขภาพทั่วไป (Health Checkup)';
    }
  };

  // กรองรายชื่อสัตว์เลี้ยงที่ไม่ซ้ำกันเพื่อสร้างปุ่มตัวเลือก
  const petList = Array.from(
    new Map(
      (history || [])
        .filter(item => item.pet_id || item.pets?.pet_id) // คัดเฉพาะรายการที่มี ID สัตว์เลี้ยง
        .map(item => {
          const id = item.pet_id || item.pets?.pet_id; // ดึงรหัสสัตว์เลี้ยง
          const name = item.pet_name || item.pets?.pet_name || `สัตว์เลี้ยง #${id}`; // ดึงชื่อสัตว์เลี้ยง
          return [id, { pet_id: id, pet_name: name }]; // จับคู่ ID กับชื่อเพื่อตัดตัวซ้ำ
        })
    ).values()
  );

  // ฟังก์ชันกรองตามสัตว์เลี้ยง สถานะ และเรียงลำดับวันที่
  const getFilteredAndSortedHistory = () => {
    let result = [...(history || [])]; // คัดลอกอาเรย์ประวัติการนัดหมายทั้งหมด

    if (selectedPetId !== 'all') { // กรองตามสัตว์เลี้ยงที่เลือก
      result = result.filter(item => (item.pet_id === selectedPetId || item.pets?.pet_id === selectedPetId));
    }

    if (selectedFilter !== 'all') { // กรองตามสถานะที่เลือก
      if (selectedFilter === 'rescheduled') {
        result = result.filter(item => isWaitingOwnerConfirm(item));
      } else if (selectedFilter === 'pending' || selectedFilter === 'confirmed') {
        result = result.filter(item => item.status === selectedFilter && !isWaitingOwnerConfirm(item));
      } else {
        result = result.filter(item => item.status === selectedFilter);
      }
    }

    result.sort((a, b) => { // เรียงลำดับตามวันและเวลานัดหมาย
      const dateTimeA = new Date(`${a.appointment_date}T${a.appointment_time || '00:00:00'}`).getTime();
      const dateTimeB = new Date(`${b.appointment_date}T${b.appointment_time || '00:00:00'}`).getTime();

      if (dateOrder === 'asc') { // เรียงจากเก่าสุดไปล่าสุด
        return dateTimeA - dateTimeB;
      }
      return dateTimeB - dateTimeA; // เรียงจากล่าสุดไปเก่าสุด
    });

    return result; // คืนค่ารายการที่ผ่านการกรองและเรียงแล้ว
  };

  // ฟังก์ชันสร้างการ์ดประวัติการนัดหมายแต่ละรายการ
  const renderHistoryCard = ({ item }) => {
    const waitingConfirm = isWaitingOwnerConfirm(item); // เช็กว่าคลินิกขอเลื่อนเวลาและรอเจ้าของยืนยันหรือไม่

    let statusColor = '#F5A623'; // สีเริ่มต้นสำหรับสถานะรอยืนยัน
    let statusLabel = 'รอยืนยัน'; // ข้อความเริ่มต้นสำหรับสถานะรอยืนยัน

    if (waitingConfirm) {
      statusColor = '#7C3AED';
      statusLabel = 'รอคุณยืนยันเวลา';
    } else if (item.status === 'confirmed') {
      statusColor = '#4CAF50';
      statusLabel = 'ใกล้ถึงแล้ว';
    } else if (item.status === 'cancelled') {
      statusColor = '#F44336';
      statusLabel = 'ยกเลิก';
    } else if (item.status === 'completed') {
      statusColor = '#2196F3';
      statusLabel = 'สำเร็จ';
    }

    const petName = item.pet_name || item.pets?.pet_name; // ดึงชื่อสัตว์เลี้ยง

    return (
      <View style={[styles.historyCard, waitingConfirm && styles.historyCardRescheduled]}>
        {/* แถวบน: ชื่อคลินิก ชื่อสัตว์เลี้ยง และป้ายสถานะ */}
        <View style={styles.historyHeader}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <Text style={styles.historyClinicName} numberOfLines={1}>
              {item.clinics?.clinic_name || item.title || 'นัดหมายคลินิก'}
            </Text>
            {petName ? (
              <View style={styles.petTagBadge}>
                <MaterialCommunityIcons name="paw" size={11} color="#0056D2" style={{ marginRight: 3 }} />
                <Text style={styles.petTagText}>{petName}</Text>
              </View>
            ) : null}
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
            <Text style={styles.statusText}>{statusLabel}</Text>
          </View>
        </View>

        {/* กล่องแจ้งเตือนเมื่อคลินิกขอเลื่อนวัน/เวลานัดหมาย */}
        {waitingConfirm && (
          <View style={styles.rescheduleBox}>
            <Feather name="calendar" size={14} color="#6D28D9" style={{ marginRight: 6, marginTop: 1 }} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rescheduleBoxTitle}>คลินิกขอเลื่อนวัน/เวลานัดหมาย</Text>
              <Text style={styles.rescheduleBoxText}>{item.status_detail}</Text>
              <Text style={styles.rescheduleBoxHint}>กด "ดูรายละเอียด" เพื่อยืนยันเวลาใหม่หรือยกเลิก</Text>
            </View>
          </View>
        )}

        {/* กล่องแสดงประเภทและชื่อบริการ */}
        <View style={styles.typeBox}>
          <View style={styles.infoRow}>
            <Feather name="tag" size={13} color="#0056D2" style={styles.infoIcon} />
            <Text style={styles.historyType}>ประเภท: {translateType(item.type)}</Text>
          </View>
          <View style={styles.infoRow}>
            <Feather name="activity" size={13} color="#444" style={styles.infoIcon} />
            <Text style={styles.historyTitleText}>บริการ: {translateTitle(item.title)}</Text>
          </View>
        </View>

        {/* แถวหมายเหตุเพิ่มเติม */}
        <View style={styles.noteRow}>
          <Feather name="file-text" size={13} color="#666" style={styles.noteIcon} />
          <Text style={styles.historyDetail}>
            {item.detail ? `หมายเหตุ: ${item.detail}` : 'ไม่มีหมายเหตุเพิ่มเติม'}
          </Text>
        </View>

        {/* กล่องแจ้งเหตุผลกรณีถูกยกเลิก */}
        {item.status === 'cancelled' && item.status_detail && (
          <View style={styles.cancelBox}>
            <Feather name="alert-circle" size={14} color="#E53E3E" style={{ marginRight: 6 }} />
            <Text style={styles.cancelBoxText}>เหตุผล: {item.status_detail}</Text>
          </View>
        )}

        {/* แถวล่าง: วันเวลานัดหมาย และปุ่มดูรายละเอียด */}
        <View style={styles.historyFooter}>
          <View style={styles.historyDateTime}>
            <Feather name="clock" size={14} color="#0056D2" style={{ marginRight: 6 }} />
            <Text style={styles.historyDateText}>
              <Text style={{ fontWeight: 'bold', color: '#333' }}>{formatThaiDate(item.appointment_date)}</Text>
              {' • '}
              {item.appointment_time?.substring(0, 5)} น.
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.detailBtn, waitingConfirm && styles.detailBtnHighlight]}
            onPress={() => onViewDetail(item.appointment_id)}
          >
            <Text style={[styles.detailBtnText, waitingConfirm && styles.detailBtnTextHighlight]}>
              {waitingConfirm ? 'ตัดสินใจ / ดูรายละเอียด' : 'ดูรายละเอียด'}
            </Text>
            <Feather name="chevron-right" size={14} color={waitingConfirm ? '#FFF' : '#0056D2'} style={{ marginLeft: 2 }} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // ส่วนของ UI
  return (
    <View style={{ flex: 1 }}>
      {/* แถบตัวกรองเลือกสัตว์เลี้ยงและปุ่มสลับการเรียงวันที่ */}
      <View style={styles.petFilterBar}>
        <View style={styles.petFilterHeader}>
          <Text style={styles.filterTitleLabel}>สัตว์เลี้ยง:</Text>
          <TouchableOpacity
            style={styles.dateSortToggleBtn}
            onPress={() => setDateOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
            activeOpacity={0.8}
          >
            <Feather name={dateOrder === 'desc' ? "arrow-down" : "arrow-up"} size={13} color="#0056D2" style={{ marginRight: 4 }} />
            <Text style={styles.dateSortToggleText}>
              {dateOrder === 'desc' ? 'วันที่ล่าสุด' : 'วันที่เก่าสุด'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ปุ่มชิปเลือกสัตว์เลี้ยงแนวนอน */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
          <TouchableOpacity
            style={[styles.petChipItem, selectedPetId === 'all' && styles.petChipItemActive]}
            onPress={() => setSelectedPetId('all')}
          >
            <Text style={[styles.petChipItemText, selectedPetId === 'all' && styles.petChipItemTextActive]}>
              ทั้งหมด
            </Text>
          </TouchableOpacity>

          {petList.map((p) => {
            const isActive = selectedPetId === p.pet_id; // เช็คว่าปุ่มสัตว์เลี้ยงตัวนี้ถูกเลือกอยู่ไหม
            return (
              <TouchableOpacity
                key={p.pet_id}
                style={[styles.petChipItem, isActive && styles.petChipItemActive]}
                onPress={() => setSelectedPetId(p.pet_id)}
              >
                <Text style={[styles.petChipItemText, isActive && styles.petChipItemTextActive]}>
                  {p.pet_name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* แถบปุ่มตัวกรองตามสถานะการนัดหมาย */}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
          <TouchableOpacity style={[styles.filterChip, selectedFilter === 'all' && styles.filterChipAll]} onPress={() => setSelectedFilter('all')}>
            <Text style={[styles.filterText, selectedFilter === 'all' && styles.filterTextActive]}>สถานะทั้งหมด</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.filterChip, selectedFilter === 'pending' && styles.filterChipPending]} onPress={() => setSelectedFilter('pending')}>
            <Text style={[styles.filterText, selectedFilter === 'pending' && styles.filterTextActive]}>รอยืนยัน</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.filterChip, selectedFilter === 'rescheduled' && styles.filterChipRescheduled]} onPress={() => setSelectedFilter('rescheduled')}>
            <Text style={[styles.filterText, selectedFilter === 'rescheduled' && styles.filterTextActive]}>รอคุณยืนยันเวลา</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.filterChip, selectedFilter === 'confirmed' && styles.filterChipConfirmed]} onPress={() => setSelectedFilter('confirmed')}>
            <Text style={[styles.filterText, selectedFilter === 'confirmed' && styles.filterTextActive]}>ใกล้ถึงแล้ว</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.filterChip, selectedFilter === 'completed' && styles.filterChipCompleted]} onPress={() => setSelectedFilter('completed')}>
            <Text style={[styles.filterText, selectedFilter === 'completed' && styles.filterTextActive]}>สำเร็จ</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.filterChip, selectedFilter === 'cancelled' && styles.filterChipCancelled]} onPress={() => setSelectedFilter('cancelled')}>
            <Text style={[styles.filterText, selectedFilter === 'cancelled' && styles.filterTextActive]}>ยกเลิก</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* รายการประวัติการนัดหมาย */}
      <FlatList
        data={getFilteredAndSortedHistory()}
        keyExtractor={(item, index) => index.toString()}
        renderItem={renderHistoryCard}
        contentContainerStyle={styles.listContainer}
        ListEmptyComponent={
          <View style={styles.emptyStateContainer}>
            <Feather name="inbox" size={48} color="#D0E1FD" style={{ marginBottom: 12 }} />
            <Text style={styles.emptyStateText}>ไม่มีประวัติการนัดหมายตามเงื่อนไขที่เลือก</Text>
          </View>
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0056D2']} tintColor="#0056D2" />
        }
      />
    </View>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  petFilterBar: { marginBottom: 6, paddingTop: 4 }, // กล่องแถบกรองสัตว์เลี้ยง
  petFilterHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 6 }, // หัวข้อแถบกรองและปุ่มเรียง
  filterTitleLabel: { fontSize: 13, fontWeight: 'bold', color: '#444' }, // ข้อความหัวข้อสัตว์เลี้ยง
  dateSortToggleBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EAF4F4', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 }, // ปุ่มสลับการเรียงวันที่
  dateSortToggleText: { fontSize: 12, color: '#0056D2', fontWeight: 'bold' }, // ตัวอักษรปุ่มเรียงวันที่

  petChipItem: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 15, backgroundColor: '#F1F5F9', marginRight: 6, borderWidth: 1, borderColor: '#CBD5E1' }, // ปุ่มเลือกสัตว์เลี้ยงปกติ
  petChipItemActive: { backgroundColor: '#0056D2', borderColor: '#0056D2' }, // ปุ่มเลือกสัตว์เลี้ยงตอนถูกเลือก
  petChipItemText: { fontSize: 12, color: '#475569', fontWeight: '600' }, // ตัวอักษรปุ่มสัตว์เลี้ยงปกติ
  petChipItemTextActive: { color: '#FFF', fontWeight: 'bold' }, // ตัวอักษรปุ่มสัตว์เลี้ยงตอนถูกเลือก

  filterContainer: { marginBottom: 10, height: 42, justifyContent: 'center' }, // แถบตัวกรองสถานะ
  filterChip: { paddingHorizontal: 14, paddingVertical: 6, backgroundColor: '#FFF', borderRadius: 20, marginRight: 8, borderWidth: 1, borderColor: '#D0E1FD', justifyContent: 'center', alignItems: 'center', height: 34 }, // ปุ่มตัวกรองสถานะ
  filterChipAll: { backgroundColor: '#0056D2', borderColor: '#0056D2' }, // สีปุ่มสถานะทั้งหมด
  filterChipPending: { backgroundColor: '#F5A623', borderColor: '#F5A623' }, // สีปุ่มรอยืนยัน
  filterChipRescheduled: { backgroundColor: '#7C3AED', borderColor: '#7C3AED' }, // สีปุ่มรอคุณยืนยันเวลา
  filterChipConfirmed: { backgroundColor: '#4CAF50', borderColor: '#4CAF50' }, // สีปุ่มใกล้ถึงแล้ว
  filterChipCompleted: { backgroundColor: '#2196F3', borderColor: '#2196F3' }, // สีปุ่มสำเร็จ
  filterChipCancelled: { backgroundColor: '#F44336', borderColor: '#F44336' }, // สีปุ่มยกเลิก
  filterText: { fontSize: 12, color: '#0056D2', fontWeight: '600' }, // ตัวอักษรปุ่มตัวกรองปกติ
  filterTextActive: { color: '#FFF' }, // ตัวอักษรปุ่มตัวกรองตอนถูกเลือก
  listContainer: { paddingHorizontal: 20, paddingBottom: 20 }, // ระยะห่างรอบรายการการ์ด

  historyCard: { backgroundColor: '#FFF', borderRadius: 12, padding: 15, marginBottom: 15, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 3, elevation: 2, borderWidth: 1, borderColor: '#EAF4F4' }, // การ์ดประวัติแต่ละใบ
  historyCardRescheduled: { borderColor: '#C4B5FD', borderWidth: 1.5 }, // ขอบเน้นสีม่วงอ่อนเมื่อรอเจ้าของยืนยันเวลา
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }, // ส่วนหัวของการ์ด
  historyClinicName: { fontSize: 16, fontWeight: 'bold', color: '#333' }, // ชื่อคลินิก
  petTagBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF', alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, marginTop: 3 }, // ป้ายชื่อสัตว์เลี้ยง
  petTagText: { fontSize: 11, color: '#0056D2', fontWeight: 'bold' }, // ตัวอักษรชื่อสัตว์เลี้ยง
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 15 }, // ป้ายสถานะมุมขวาบน
  statusText: { color: '#FFF', fontSize: 11, fontWeight: 'bold' }, // ตัวอักษรในป้ายสถานะ

  rescheduleBox: { backgroundColor: '#F5F3FF', padding: 10, borderRadius: 8, marginBottom: 10, borderWidth: 1, borderColor: '#DDD6FE', flexDirection: 'row', alignItems: 'flex-start' }, // กล่องแจ้งเตือนคลินิกขอเลื่อนนัด
  rescheduleBoxTitle: { fontSize: 12, fontWeight: 'bold', color: '#5B21B6', marginBottom: 2 }, // หัวข้อแจ้งเตือนเลื่อนนัด
  rescheduleBoxText: { fontSize: 12, color: '#6D28D9', lineHeight: 17 }, // รายละเอียดการเลื่อนนัด
  rescheduleBoxHint: { fontSize: 11, color: '#7C3AED', fontWeight: '600', marginTop: 4 }, // คำแนะนำให้กดเข้าไปตัดสินใจ

  typeBox: { backgroundColor: '#F8FBFF', padding: 10, borderRadius: 8, marginBottom: 10, borderWidth: 1, borderColor: '#EAF4F4' }, // กล่องประเภทและบริการ
  infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 }, // แถวข้อมูลย่อย
  infoIcon: { marginRight: 8 }, // ระยะห่างไอคอน
  historyType: { fontSize: 13, fontWeight: '600', color: '#0056D2' }, // ข้อความประเภท
  historyTitleText: { fontSize: 13, color: '#444' }, // ข้อความบริการ

  noteRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12, paddingHorizontal: 4 }, // แถวหมายเหตุ
  noteIcon: { marginRight: 8, marginTop: 2 }, // ไอคอนหมายเหตุ
  historyDetail: { fontSize: 13, color: '#666', flex: 1 }, // ข้อความหมายเหตุ

  cancelBox: { backgroundColor: '#FFF5F5', padding: 10, borderRadius: 8, marginBottom: 12, borderWidth: 1, borderColor: '#FED7D7', flexDirection: 'row', alignItems: 'center' }, // กล่องแจ้งเหตุผลยกเลิก
  cancelBoxText: { fontSize: 12, color: '#E53E3E', flex: 1 }, // ข้อความเหตุผลยกเลิก

  historyFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#F0F0F0', paddingTop: 12 }, // ส่วนท้ายของการ์ด
  historyDateTime: { flexDirection: 'row', alignItems: 'center' }, // กล่องวันเวลานัด
  historyDateText: { fontSize: 13, color: '#666' }, // ตัวอักษรวันเวลานัด

  detailBtn: { backgroundColor: '#EAF4F4', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, flexDirection: 'row', alignItems: 'center' }, // ปุ่มดูรายละเอียด
  detailBtnHighlight: { backgroundColor: '#6D28D9' }, // ปุ่มเน้นสีม่วงเมื่อรอเจ้าของตัดสินใจ
  detailBtnText: { color: '#0056D2', fontSize: 12, fontWeight: 'bold' }, // ตัวอักษรปุ่มดูรายละเอียด
  detailBtnTextHighlight: { color: '#FFF' }, // ตัวอักษรสีขาวบนปุ่มสีม่วง

  emptyStateContainer: { alignItems: 'center', justifyContent: 'center', marginTop: 60 }, // กล่องแสดงตอนไม่มีข้อมูล
  emptyStateText: { color: '#999', fontSize: 14 } // ข้อความตอนไม่มีข้อมูล
});