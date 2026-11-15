import React, { useState, useCallback } from 'react';
import { StyleSheet, Text, View, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import { useFocusEffect } from '@react-navigation/native';
import { API_URL } from '../../config';

// ฟังก์ชันแปลงวันที่เป็นรูปแบบไทย
const formatThaiDate = (dateString) => {
  if (!dateString) return '-'; // ถ้าไม่มีข้อมูลวันที่ให้คืนค่า -
  const datePart = String(dateString).split('T')[0].split(' ')[0]; // ตัดเอาเฉพาะส่วนวันที่ YYYY-MM-DD
  const parts = datePart.split('-'); // แยกปี เดือน วัน ออกจากกันด้วยเครื่องหมายขีด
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

// Component หลักของหน้าประวัติการรักษารวมทั้งหมด
export default function AllVisitHistory({ navigation }) {
  // State เก็บข้อมูลในหน้าจอ
  const [visitHistory, setVisitHistory] = useState([]); // เก็บรายการประวัติการรักษาทั้งหมด
  const [loading, setLoading] = useState(true); // สถานะกำลังโหลดข้อมูลครั้งแรก
  const [refreshing, setRefreshing] = useState(false); // สถานะดึงหน้าจอเพื่อรีเฟรช

  const [selectedPetId, setSelectedPetId] = useState('all'); // เก็บ ID สัตว์เลี้ยงที่เลือกกรอง ('all' คือทั้งหมด)
  const [dateSort, setDateSort] = useState('desc'); // เก็บรูปแบบการเรียงวันที่ ('desc' ล่าสุด, 'asc' เก่าสุด)

  // ฟังก์ชันดึงข้อมูลประวัติการรักษาทั้งหมดของเจ้าของ
  const fetchAllVisits = async () => {
    try {
      const ownerString = await SecureStore.getItemAsync('pet_owners'); // ดึงข้อมูลผู้ใช้ที่ล็อกอินจากเครื่อง
      if (!ownerString) return; // ถ้าไม่มีข้อมูลให้หยุดทำงาน

      const owner = JSON.parse(ownerString); // แปลงข้อมูล JSON String เป็น Object
      const ownerId = owner.pet_owner_id ?? owner.pet_owners_id; // ดึงรหัส ID ของเจ้าของสัตว์เลี้ยง

      const response = await fetch(`${API_URL}/visit-records/owner/${ownerId}`); // ยิง API ขอประวัติการรักษาทั้งหมด
      if (response.ok) { // เช็คว่าเซิร์ฟเวอร์ตอบกลับสำเร็จ
        const data = await response.json(); // แปลงผลลัพธ์เป็น JSON
        setVisitHistory(data); // นำข้อมูลไปอัปเดตลง State
      }
    } catch (error) {
      console.log("Fetch All Visit History Error:", error); // แสดง Error ใน Console กรณีเชื่อมต่อพลาด
    } finally {
      setLoading(false); // ปิดตัวหมุนโหลดหน้าจอหลัก
      setRefreshing(false); // ปิดตัวหมุนตอนดึงรีเฟรช
    }
  };

  // โหลดข้อมูลใหม่ทุกครั้งที่เปิดกลับมาหน้านี้
  useFocusEffect(
    useCallback(() => {
      fetchAllVisits(); // เรียกฟังก์ชันดึงข้อมูลประวัติทั้งหมด
    }, [])
  );

  // ฟังก์ชันทำงานเมื่อผู้ใช้ดึงหน้าจอลงเพื่อรีเฟรช
  const onRefresh = () => {
    setRefreshing(true); // เปิดสถานะกำลังรีเฟรช
    fetchAllVisits(); // ดึงข้อมูลจากเซิร์ฟเวอร์ใหม่
  };

  // กรองรายชื่อสัตว์เลี้ยงที่ไม่ซ้ำกันเพื่อสร้างปุ่มตัวเลือกด้านบน
  const petList = Array.from(
    new Map(
      visitHistory
        .filter((v) => v.pet_id && v.pet_name) // คัดเฉพาะรายการที่มี ID และชื่อสัตว์เลี้ยง
        .map((v) => [v.pet_id, { pet_id: v.pet_id, pet_name: v.pet_name }]) // จับคู่ ID กับชื่อเพื่อตัดตัวซ้ำ
    ).values()
  );

  // ฟังก์ชันกรองตามสัตว์เลี้ยงและเรียงลำดับตามวันที่
  const getFilteredAndSortedVisits = () => {
    let list = [...visitHistory]; // คัดลอกอาเรย์ประวัติทั้งหมดออกมา

    if (selectedPetId !== 'all') { // ถ้าไม่ได้เลือกดูทั้งหมด
      list = list.filter((item) => item.pet_id === selectedPetId); // กรองเฉพาะประวัติของสัตว์เลี้ยงที่เลือก
    }

    list.sort((a, b) => { // เรียงลำดับตามวันและเวลาที่เข้ารับบริการ
      const timeA = new Date(`${a.visit_date}T${a.visit_time || '00:00:00'}`).getTime(); // แปลงวันเวลารายการ A เป็นตัวเลข
      const timeB = new Date(`${b.visit_date}T${b.visit_time || '00:00:00'}`).getTime(); // แปลงวันเวลารายการ B เป็นตัวเลข
      return dateSort === 'desc' ? timeB - timeA : timeA - timeB; // เรียงจากล่าสุดไปเก่าสุด หรือ เก่าสุดไปล่าสุด
    });

    return list; // คืนค่ารายการที่กรองและเรียงเสร็จแล้ว
  };

  // ฟังก์ชันสร้างการ์ดแสดงประวัติการรักษาแต่ละรายการ
  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={() => {
        if (item.pet_id) {
          navigation.navigate('PetDetail', {
            petId: item.pet_id, // ส่งรหัสสัตว์เลี้ยงไปหน้าถัดไป
            initialTab: 'health' // เปิดแท็บประวัติสุขภาพทันที
          });
        }
      }}
    >
      {/* แถวบน: ป้ายชื่อสัตว์เลี้ยง และ วันเวลาที่ตรวจ */}
      <View style={styles.cardHeader}>
        <View style={styles.petBadge}>
          <MaterialCommunityIcons name="paw" size={13} color="#2563EB" style={{ marginRight: 4 }} />
          <Text style={styles.petNameText}>{item.pet_name || 'สัตว์เลี้ยง'}</Text>
        </View>
        <Text style={styles.dateText}>{formatThaiDate(item.visit_date)} • {item.visit_time?.substring(0, 5)} น.</Text>
      </View>

      {/* หัวข้อผลการวินิจฉัยหรืออาการ */}
      <Text style={styles.diagnosisTitle}>
        {item.diagnosis || item.symptoms || 'บันทึกการเข้ารับบริการ'}
      </Text>

      {/* รายละเอียดวิธีการรักษา */}
      <Text style={styles.treatmentText} numberOfLines={2}>
        การรักษา: {item.treatment || 'ไม่มีข้อมูลรายละเอียด'}
      </Text>

      {/* แถวล่าง: ชื่อสัตวแพทย์ และ ลูกศร */}
      <View style={styles.cardFooter}>
        <Text style={styles.vetText}>
          {item.vet_name ? `${item.vet_name}` : 'สัตวแพทย์ผู้ดูแล'}
        </Text>
        <Feather name="chevron-right" size={16} color="#2563EB" />
      </View>
    </TouchableOpacity>
  );

  // แสดงหน้าโหลดข้อมูลถ้ายังดึงข้อมูลครั้งแรกไม่เสร็จ
  if (loading && !refreshing) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  // ส่วนของ UI
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* แถบ Header ด้านบน */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>ประวัติการรักษารวมทั้งหมด</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* ส่วนตัวกรองสัตว์เลี้ยงและปุ่มเรียงลำดับวันที่ */}
      <View style={styles.filterSection}>
        <View style={styles.filterRowHeader}>
          <Text style={styles.filterSectionTitle}>เลือกสัตว์เลี้ยง:</Text>
          <TouchableOpacity
            style={styles.sortToggleBtn}
            onPress={() => setDateSort(prev => prev === 'desc' ? 'asc' : 'desc')}
            activeOpacity={0.8}
          >
            <Feather name={dateSort === 'desc' ? "arrow-down" : "arrow-up"} size={14} color="#2563EB" style={{ marginRight: 4 }} />
            <Text style={styles.sortToggleText}>
              {dateSort === 'desc' ? 'วันที่ล่าสุด' : 'วันที่เก่าสุด'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* แถบปุ่มเลือกสัตว์เลี้ยงแบบเลื่อนแนวนอน */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }}>
          <TouchableOpacity
            style={[styles.petChip, selectedPetId === 'all' && styles.petChipActive]}
            onPress={() => setSelectedPetId('all')}
          >
            <Text style={[styles.petChipText, selectedPetId === 'all' && styles.petChipTextActive]}>
              สัตว์เลี้ยงทั้งหมด
            </Text>
          </TouchableOpacity>

          {petList.map((p) => {
            const isActive = selectedPetId === p.pet_id; // เช็คว่าปุ่มสัตว์เลี้ยงตัวนี้ถูกเลือกอยู่ไหม
            return (
              <TouchableOpacity
                key={p.pet_id}
                style={[styles.petChip, isActive && styles.petChipActive]}
                onPress={() => setSelectedPetId(p.pet_id)}
              >
                <Text style={[styles.petChipText, isActive && styles.petChipTextActive]}>
                  {p.pet_name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* รายการประวัติการรักษาทั้งหมด */}
      <FlatList
        data={getFilteredAndSortedVisits()}
        keyExtractor={(item, index) => item.visit_id ? item.visit_id.toString() : index.toString()}
        renderItem={renderItem}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <MaterialCommunityIcons name="clipboard-text-off-outline" size={48} color="#94A3B8" />
            <Text style={styles.emptyText}>ไม่พบประวัติการรักษา</Text>
          </View>
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2563EB']} />
        }
      />
    </SafeAreaView>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F8FA' }, // พื้นหลังหลัก
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F8FA' }, // จัดตัวหมุนให้อยู่กลางจอ
  header: {
    backgroundColor: '#20435C', // สีแถบส่วนหัว
    paddingHorizontal: 16, // ระยะห่างซ้ายขวา
    paddingVertical: 14, // ระยะห่างบนล่าง
    flexDirection: 'row', // จัดเรียงแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    justifyContent: 'space-between', // กระจายซ้าย-กลาง-ขวา
  },
  backButton: { padding: 4 }, // พื้นที่กดปุ่มย้อนกลับ
  headerTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold' }, // ตัวอักษรหัวข้อ

  filterSection: { backgroundColor: '#FFF', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#E2E8F0' }, // กล่องตัวกรองด้านบน
  filterRowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, marginBottom: 8 }, // แถวหัวข้อตัวกรองกับปุ่มเรียง
  filterSectionTitle: { fontSize: 13, fontWeight: 'bold', color: '#475569' }, // ข้อความเลือกสัตว์เลี้ยง
  sortToggleBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }, // ปุ่มสลับการเรียงวันที่
  sortToggleText: { fontSize: 12, color: '#2563EB', fontWeight: 'bold' }, // ตัวอักษรปุ่มเรียงวันที่

  petChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 18, backgroundColor: '#F1F5F9', marginRight: 8, borderWidth: 1, borderColor: '#CBD5E1' }, // ปุ่มเลือกสัตว์เลี้ยงปกติ
  petChipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' }, // ปุ่มเลือกสัตว์เลี้ยงตอนถูกเลือก
  petChipText: { fontSize: 12, color: '#475569', fontWeight: '600' }, // ตัวอักษรชื่อสัตว์เลี้ยงปกติ
  petChipTextActive: { color: '#FFF', fontWeight: 'bold' }, // ตัวอักษรชื่อสัตว์เลี้ยงตอนถูกเลือก

  listContainer: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 30 }, // ระยะห่างรอบรายการการ์ด
  card: {
    backgroundColor: '#FFF', // พื้นหลังการ์ด
    borderRadius: 14, // มุมโค้ง
    padding: 16, // ระยะห่างภายใน
    marginBottom: 12, // ระยะห่างระหว่างการ์ด
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#E2E8F0', // สีขอบ
    shadowColor: '#000', // สีเงา
    shadowOpacity: 0.03, // ความจางเงา
    shadowRadius: 3, // รัศมีเงา
    elevation: 1, // เงาบน Android
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }, // แถวบนของการ์ด
  petBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }, // ป้ายชื่อสัตว์เลี้ยง
  petNameText: { color: '#2563EB', fontSize: 12, fontWeight: 'bold' }, // ตัวอักษรชื่อสัตว์เลี้ยง
  dateText: { fontSize: 11, color: '#64748B', fontWeight: '500' }, // ตัวอักษรวันที่และเวลา
  diagnosisTitle: { fontSize: 15, fontWeight: 'bold', color: '#1E293B', marginBottom: 4 }, // หัวข้ออาการหรือผลวินิจฉัย
  treatmentText: { fontSize: 13, color: '#475569', marginBottom: 12, lineHeight: 18 }, // รายละเอียดการรักษา
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#F8FAFC', paddingTop: 10 }, // แถวล่างของการ์ด
  vetText: { fontSize: 12, color: '#64748B', fontWeight: '500' }, // ชื่อสัตวแพทย์
  emptyContainer: { alignItems: 'center', justifyContent: 'center', marginTop: 60 }, // กล่องแสดงตอนไม่มีข้อมูล
  emptyText: { color: '#94A3B8', fontSize: 14, marginTop: 10, fontWeight: '500' } // ข้อความไม่พบประวัติ
});