import React, { useState, useCallback, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, ActivityIndicator, Image, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import * as SecureStore from 'expo-secure-store';
import { API_URL } from '../../config';
import { calcAge, formatWeight, animalEmoji } from './PetUtils';

// Component หลักของหน้ารายชื่อสัตว์เลี้ยงทั้งหมด
export default function Pets({ navigation }) {
  // State และ Ref เก็บข้อมูลในหน้าจอ
  const [pets, setPets] = useState([]); // เก็บรายการสัตว์เลี้ยงทั้งหมดของผู้ใช้
  const [isLoading, setIsLoading] = useState(true); // สถานะกำลังโหลดข้อมูลครั้งแรก
  const [refreshing, setRefreshing] = useState(false); // สถานะดึงหน้าจอเพื่อรีเฟรช
  const [errorMsg, setErrorMsg] = useState(''); // เก็บข้อความแจ้งเตือนกรณีโหลดข้อมูลพลาด
  const [sortOption, setSortOption] = useState('newest'); // เก็บตัวเลือกการเรียงลำดับ ('newest', 'name', 'age_desc', 'age_asc')
  const hasLoaded = useRef(false); // เช็คว่าเคยโหลดข้อมูลครั้งแรกไปแล้วหรือยัง

  // ฟังก์ชันดึงข้อมูลสัตว์เลี้ยงทั้งหมดของเจ้าของจาก API
  const loadPets = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setIsLoading(true); // แสดงตัวหมุนโหลดเฉพาะตอนโหลดครั้งแรก
      setErrorMsg(''); // ล้างข้อความ Error เดิม

      const ownerString = await SecureStore.getItemAsync('pet_owners'); // ดึงข้อมูลผู้ใช้ที่ล็อกอินจากเครื่อง
      if (!ownerString) { // ถ้าไม่มีข้อมูลผู้ใช้ให้ตั้งรายการเป็นว่าง
        setPets([]);
        return;
      }

      const owner = JSON.parse(ownerString); // แปลง JSON String เป็น Object
      const ownerId = owner.pet_owner_id ?? owner.pet_owners_id; // ดึงรหัส ID ของเจ้าของสัตว์เลี้ยง

      const response = await fetch(`${API_URL}/pets/${ownerId}`); // ยิง API ขอรายชื่อสัตว์เลี้ยง
      const responseText = await response.text(); // อ่านข้อความตอบกลับจากเซิร์ฟเวอร์

      let result;
      try {
        result = JSON.parse(responseText); // แปลงผลลัพธ์เป็น JSON
      } catch (e) {
        throw new Error(`เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง (Status: ${response.status})`);
      }

      if (!response.ok) throw new Error(result.message || 'ดึงข้อมูลไม่สำเร็จ');
      setPets(result.pets || []); // อัปเดตรายชื่อสัตว์เลี้ยงลง State
    } catch (error) {
      console.log('Fetch Pets Error:', error.message); // แสดง Error ใน Console
      setErrorMsg('ไม่สามารถโหลดข้อมูลสัตว์เลี้ยงได้ ลองดึงหน้าจอลงเพื่อรีเฟรชอีกครั้ง'); // ตั้งข้อความแจ้งเตือนบนหน้าจอ
    } finally {
      setIsLoading(false); // ปิดตัวหมุนโหลดหลัก
      setRefreshing(false); // ปิดตัวหมุนตอนดึงรีเฟรช
    }
  }, []);

  // โหลดข้อมูลใหม่ทุกครั้งที่เปิดกลับมาหน้านี้ (แบบ Silent หากเคยโหลดแล้ว)
  useFocusEffect(
    useCallback(() => {
      loadPets({ silent: hasLoaded.current });
      hasLoaded.current = true;
    }, [loadPets])
  );

  // ฟังก์ชันทำงานเมื่อผู้ใช้ดึงหน้าจอลงเพื่อรีเฟรช
  const onRefresh = () => {
    setRefreshing(true); // เปิดสถานะกำลังรีเฟรช
    loadPets({ silent: true }); // ดึงข้อมูลใหม่แบบไม่แสดงตัวหมุนกลางจอ
  };

  // คำนวณเรียงลำดับข้อมูลตาม Sort Option ที่เลือก
  const getSortedPets = () => {
    let list = [...pets]; // คัดลอกอาเรย์สัตว์เลี้ยงออกมาจัดเรียง
    if (sortOption === 'name') {
      // เรียงตามชื่อภาษาไทย ก-ฮ
      list.sort((a, b) => (a.pet_name || '').localeCompare(b.pet_name || '', 'th'));
    } else if (sortOption === 'age_desc') {
      // อายุมาก -> น้อย (วันเกิดเก่าที่สุดก่อน)
      list.sort((a, b) => {
        const tA = a.birthdate ? new Date(a.birthdate).getTime() : 0;
        const tB = b.birthdate ? new Date(b.birthdate).getTime() : 0;
        return tA - tB;
      });
    } else if (sortOption === 'age_asc') {
      // อายุน้อย -> มาก (วันเกิดใหม่ที่สุดก่อน)
      list.sort((a, b) => {
        const tA = a.birthdate ? new Date(a.birthdate).getTime() : 0;
        const tB = b.birthdate ? new Date(b.birthdate).getTime() : 0;
        return tB - tA;
      });
    } else {
      // วันที่เพิ่มล่าสุด (Default)
      list.sort((a, b) => (b.pet_id || 0) - (a.pet_id || 0));
    }
    return list; // คืนค่ารายการที่เรียงเสร็จแล้ว
  };

  // ตัวเลือกปุ่มชิปสำหรับเรียงลำดับสัตว์เลี้ยง
  const sortChips = [
    { key: 'newest', label: 'ล่าสุด' },
    { key: 'name', label: 'ชื่อ (ก-ฮ)' },
    { key: 'age_desc', label: 'อายุมาก → น้อย' },
    { key: 'age_asc', label: 'อายุน้อย → มาก' },
  ];

  // ส่วนของ UI
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="dark" />

      {/* ส่วนหัวและแถบปุ่มเรียงลำดับ */}
      <View style={styles.headerBox}>
        <Text style={styles.title}>สัตว์เลี้ยงของคุณ</Text>
        <Text style={styles.subtitle}>แตะที่การ์ดเพื่อดูรายละเอียดและประวัติสุขภาพ</Text>

        {/* แถบปุ่ม Sort Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sortContainer}>
          {sortChips.map((chip) => {
            const isActive = sortOption === chip.key; // เช็คว่าปุ่มเรียงลำดับนี้ถูกเลือกอยู่ไหม
            return (
              <TouchableOpacity
                key={chip.key}
                style={[styles.sortChip, isActive && styles.sortChipActive]}
                onPress={() => setSortOption(chip.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.sortChipText, isActive && styles.sortChipTextActive]}>
                  {chip.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* รายการการ์ดสัตว์เลี้ยง */}
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#2563EB']} />}
      >
        {isLoading ? (
          <ActivityIndicator size="large" color="#2563EB" style={{ marginTop: 50 }} />
        ) : pets.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>🐾</Text>
            <Text style={styles.emptyText}>{errorMsg ? 'โหลดข้อมูลไม่สำเร็จ' : 'ยังไม่มีสัตว์เลี้ยงในระบบ'}</Text>
            <Text style={styles.emptySubText}>
              {errorMsg || 'เมื่อคลินิกลงทะเบียนสัตว์เลี้ยงให้คุณ ข้อมูลจะแสดงที่นี่อัตโนมัติ'}
            </Text>
          </View>
        ) : (
          getSortedPets().map((pet) => {
            const weightText = formatWeight(pet.weight); // แปลงค่าน้ำหนักให้อยู่ในรูปแบบพร้อมแสดงผล
            return (
              <TouchableOpacity
                key={pet.pet_id}
                style={styles.card}
                activeOpacity={0.85}
                onPress={() => navigation.navigate('PetDetail', { pet })}
              >
                {/* รูปโปรไฟล์หรืออีโมจิสัตว์เลี้ยง */}
                <View style={styles.avatarWrap}>
                  {pet.pet_image_url ? (
                    <Image source={{ uri: pet.pet_image_url }} style={styles.avatarImage} />
                  ) : (
                    <Text style={styles.avatarEmoji}>{animalEmoji(pet.animal_type)}</Text>
                  )}
                </View>

                {/* ข้อมูลชื่อ ชนิด สายพันธุ์ และป้ายข้อมูลย่อย */}
                <View style={styles.info}>
                  <Text style={styles.petName} numberOfLines={1}>{pet.pet_name}</Text>
                  <Text style={styles.petType} numberOfLines={1}>{pet.animal_type}</Text>
                  <Text style={styles.petBreed} numberOfLines={1}>พันธุ์ {pet.species || '-'}</Text>

                  {/* แถวป้ายอายุ น้ำหนัก และสถานะการยืนยัน */}
                  <View style={styles.chipRow}>
                    {pet.birthdate ? (
                      <View style={[styles.chip, styles.chipBlue]}>
                        <Text style={styles.chipBlueText}>{calcAge(pet.birthdate, true)}</Text>
                      </View>
                    ) : null}
                    {weightText !== '-' ? (
                      <View style={[styles.chip, styles.chipPurple]}>
                        <Text style={styles.chipPurpleText}>{weightText}</Text>
                      </View>
                    ) : null}
                    {pet.verified ? (
                      <View style={[styles.chip, styles.chipGreen]}>
                        <Text style={styles.chipGreenText}>ยืนยันแล้ว</Text>
                      </View>
                    ) : (
                      <View style={[styles.chip, styles.chipOrange]}>
                        <Text style={styles.chipOrangeText}>รอการยืนยัน</Text>
                      </View>
                    )}
                  </View>
                </View>

                {/* ปุ่มไอคอนลูกศรด้านขวา */}
                <View style={styles.arrowBtn}>
                  <Feather name="chevron-right" size={18} color="#2563EB" />
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F8FA' }, // พื้นหลังหลัก
  headerBox: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 }, // กล่องส่วนหัวด้านบน
  title: { fontSize: 22, fontWeight: 'bold', color: '#20435C' }, // หัวข้อหลัก
  subtitle: { fontSize: 13, color: '#64748B', marginTop: 2, marginBottom: 12 }, // คำอธิบายรอง

  sortContainer: { flexDirection: 'row', marginBottom: 6 }, // แถวปุ่มเรียงลำดับแนวนอน
  sortChip: {
    paddingHorizontal: 12, // ระยะห่างซ้ายขวา
    paddingVertical: 6, // ระยะห่างบนล่าง
    borderRadius: 16, // มุมโค้งมน
    backgroundColor: '#E2E8F0', // สีพื้นหลังปุ่มปกติ
    marginRight: 8, // ระยะห่างระหว่างปุ่ม
  },
  sortChipActive: { backgroundColor: '#2563EB' }, // สีพื้นหลังปุ่มตอนถูกเลือก
  sortChipText: { fontSize: 12, color: '#475569', fontWeight: '600' }, // ตัวอักษรปุ่มปกติ
  sortChipTextActive: { color: '#FFFFFF', fontWeight: 'bold' }, // ตัวอักษรปุ่มตอนถูกเลือก

  content: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 60 }, // ระยะห่างรอบรายการการ์ด
  card: {
    flexDirection: 'row', // จัดเรียงแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    backgroundColor: '#FFFFFF', // พื้นหลังการ์ดสีขาว
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#E2E8F0', // สีขอบ
    borderRadius: 14, // มุมโค้ง
    padding: 14, // ระยะห่างภายใน
    marginBottom: 12, // ระยะห่างระหว่างการ์ด
    shadowColor: '#000', // สีเงา
    shadowOpacity: 0.03, // ความจางเงา
    shadowRadius: 3, // รัศมีเงา
    elevation: 1, // เงาบน Android
  },
  avatarWrap: {
    width: 72, // ความกว้างวงกลมรูป
    height: 72, // ความสูงวงกลมรูป
    borderRadius: 36, // มุมโค้งวงกลม
    backgroundColor: '#F1F5F9', // สีพื้นหลังตอนไม่มีรูป
    borderWidth: 2, // ขอบสีขาว
    borderColor: '#FFFFFF',
    alignItems: 'center', // จัดกึ่งกลางแนวนอน
    justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
    overflow: 'hidden', // ตัดส่วนเกินรูปภาพ
    marginRight: 14, // ระยะห่างด้านขวา
  },
  avatarImage: { width: '100%', height: '100%' }, // รูปโปรไฟล์เต็มกรอบ
  avatarEmoji: { fontSize: 32 }, // ขนาดอีโมจิแทนรูป

  info: { flex: 1, marginRight: 8 }, // กล่องรายละเอียดสัตว์เลี้ยงตรงกลาง
  petName: { fontSize: 17, fontWeight: 'bold', color: '#1E293B' }, // ชื่อสัตว์เลี้ยง
  petType: { fontSize: 12, color: '#64748B', marginTop: 1 }, // ชนิดสัตว์เลี้ยง
  petBreed: { fontSize: 12, color: '#20435C', fontWeight: '500', marginTop: 1 }, // สายพันธุ์

  chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }, // แถวป้ายแท็กข้อมูลย่อย
  chip: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, marginRight: 6, marginBottom: 4 }, // สไตล์พื้นฐานป้ายแท็ก
  chipBlue: { backgroundColor: '#EFF6FF' }, // ป้ายอายุสีฟ้าอ่อน
  chipBlueText: { color: '#2563EB', fontSize: 11, fontWeight: 'bold' }, // ตัวอักษรป้ายอายุ
  chipPurple: { backgroundColor: '#F1F5F9' }, // ป้ายน้ำหนักสีเทาอ่อน
  chipPurpleText: { color: '#475569', fontSize: 11, fontWeight: 'bold' }, // ตัวอักษรป้ายน้ำหนัก
  chipGreen: { backgroundColor: '#DCFCE7' }, // ป้ายยืนยันแล้วสีเขียวอ่อน
  chipGreenText: { color: '#16A34A', fontSize: 11, fontWeight: 'bold' }, // ตัวอักษรยืนยันแล้ว
  chipOrange: { backgroundColor: '#FEF3C7' }, // ป้ายรอยืนยันสีส้มอ่อน
  chipOrangeText: { color: '#D97706', fontSize: 11, fontWeight: 'bold' }, // ตัวอักษรรอยืนยัน

  arrowBtn: {
    width: 32, // ความกว้างวงกลมลูกศร
    height: 32, // ความสูงวงกลมลูกศร
    borderRadius: 16, // มุมโค้งวงกลม
    backgroundColor: '#EFF6FF', // พื้นหลังสีฟ้าอ่อน
    alignItems: 'center', // จัดกึ่งกลางแนวนอน
    justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
  },

  emptyContainer: { alignItems: 'center', marginTop: 60, paddingHorizontal: 20 }, // กล่องแสดงตอนไม่มีข้อมูล
  emptyEmoji: { fontSize: 48, marginBottom: 12 }, // อีโมจิอุ้งเท้าขนาดใหญ่
  emptyText: { fontSize: 16, fontWeight: 'bold', color: '#64748B' }, // หัวข้อตอนไม่มีข้อมูล
  emptySubText: { fontSize: 13, color: '#94A3B8', marginTop: 6, textAlign: 'center', lineHeight: 20 }, // คำอธิบายตอนไม่มีข้อมูล
});