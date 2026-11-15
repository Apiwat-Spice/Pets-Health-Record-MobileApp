import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, ActivityIndicator, Pressable, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import * as ImagePicker from 'expo-image-picker';
import { API_URL } from '../../config';
import { splitCautions } from './PetUtils';

import PetGeneralTab from './PetGeneralTab';
import PetHealthTab from './PetHealthTab';
import PetQrTab from './PetQrTab';

// Component หลักของหน้ารายละเอียดสัตว์เลี้ยง
export default function PetDetail({ navigation, route }) {
  // รับค่าพารามิเตอร์ที่ส่งมาจากหน้าก่อนหน้า
  const routeParams = route.params || {};
  const passedPet = routeParams.pet; // ข้อมูลสัตว์เลี้ยงเบื้องต้น (ถ้ามี)
  const targetPetId = routeParams.petId || passedPet?.pet_id; // รหัสสัตว์เลี้ยงที่ต้องการดูข้อมูล

  // State เก็บข้อมูลในหน้าจอ
  const [pet, setPet] = useState(passedPet || null); // เก็บข้อมูลโปรไฟล์สัตว์เลี้ยง
  const [upcoming, setUpcoming] = useState([]); // เก็บรายการนัดหมายล่วงหน้า
  const [history, setHistory] = useState([]); // เก็บประวัติการรักษาทั้งหมด
  const [weightTrend, setWeightTrend] = useState([]); // เก็บข้อมูลน้ำหนักสำหรับวาดกราฟ
  const [stats, setStats] = useState({ checkup: 0, vaccine: 0, consultation: 0, neuter: 0, grooming: 0, other: 0 }); // เก็บสถิติการใช้บริการแต่ละประเภท
  const [isLoading, setIsLoading] = useState(!passedPet); // สถานะกำลังโหลดข้อมูลครั้งแรก
  const [refreshing, setRefreshing] = useState(false); // สถานะดึงหน้าจอเพื่อรีเฟรช

  const initialTab = routeParams.initialTab || 'general'; // แท็บเริ่มต้นที่ต้องการเปิด
  const [activeTab, setActiveTab] = useState(initialTab); // เก็บแท็บที่กำลังเปิดอยู่ ('general', 'health', 'qrcode')
  const [uploadingImage, setUploadingImage] = useState(false); // สถานะกำลังอัปโหลดรูปโปรไฟล์สัตว์เลี้ยง
  const [isResettingQr, setIsResettingQr] = useState(false); // สถานะกำลังรีเซ็ต QR Code

  // ฟังก์ชันดึงข้อมูลรายละเอียดของสัตว์เลี้ยงทั้งหมดจาก API
  const fetchPetDetail = useCallback(async () => {
    if (!targetPetId) { // ถ้าไม่มีรหัสสัตว์เลี้ยงให้หยุดโหลด
      setIsLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const ownerString = await SecureStore.getItemAsync('pet_owners'); // ดึงข้อมูลเจ้าของจากเครื่อง
      if (!ownerString) return;
      const owner = JSON.parse(ownerString);
      const ownerId = owner.pet_owner_id ?? owner.pet_owners_id; // ดึงรหัสเจ้าของสัตว์เลี้ยง

      const response = await fetch(`${API_URL}/pets/detail/${targetPetId}?ownerId=${ownerId}`); // ยิง API ขอข้อมูลรายละเอียดสัตว์เลี้ยง
      if (response.ok) { // ถ้าดึงข้อมูลสำเร็จ
        const data = await response.json();
        setPet(data.pet); // อัปเดตข้อมูลสัตว์เลี้ยง
        setUpcoming(data.upcoming || []); // อัปเดตนัดหมายล่วงหน้า
        setHistory(data.history || []); // อัปเดตประวัติการรักษา
        setWeightTrend(data.weightTrend || []); // อัปเดตกราฟน้ำหนัก
        setStats(data.stats || { checkup: 0, vaccine: 0, consultation: 0, neuter: 0, grooming: 0, other: 0 }); // อัปเดตสถิติบริการ
      }
    } catch (error) {
      console.log('Fetch Pet Detail Error:', error); // แสดง Error ใน Console
    } finally {
      setIsLoading(false); // ปิดตัวหมุนโหลดหน้าจอหลัก
      setRefreshing(false); // ปิดตัวหมุนตอนดึงรีเฟรช
    }
  }, [targetPetId]);

  // โหลดข้อมูลเมื่อเปิดหน้านี้
  useEffect(() => {
    fetchPetDetail(); // เรียกฟังก์ชันโหลดข้อมูลสัตว์เลี้ยง
  }, [fetchPetDetail]);

  // ฟังก์ชันเมื่อผู้ใช้เลื่อนหน้าจอลงมาเพื่อรีเฟรช
  const onRefresh = useCallback(() => {
    setRefreshing(true); // เปิดสถานะกำลังรีเฟรช
    fetchPetDetail(); // ดึงข้อมูลจากเซิร์ฟเวอร์ใหม่
  }, [fetchPetDetail]);

  // คำนวณหาน้ำหนักล่าสุดจากประวัติการเข้ารับบริการ (ถ้าวัดไว้) หากไม่มีจะใช้ค่าน้ำหนักจากโปรไฟล์เดิม
  const latestRecordedWeight = history?.find(
    (h) => h.weight !== null && h.weight !== undefined && Number(h.weight) > 0
  )?.weight ?? pet?.weight;

  // ฟังก์ชันเลือกรูปภาพจากเครื่องและอัปโหลดเปลี่ยนรูปโปรไฟล์สัตว์เลี้ยง
  const handlePickAndUploadImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], // เลือกเฉพาะไฟล์รูปภาพ
      allowsEditing: true, // เปิดให้ครอปตัดรูปได้
      aspect: [1, 1], // สัดส่วนสี่เหลี่ยมจัตุรัส
      quality: 0.8, // คุณภาพรูปภาพ 80%
    });

    if (result.canceled) return; // ถ้ายกเลิกการเลือกรูปให้หยุดทำงาน

    const selectedUri = result.assets[0].uri; // ที่อยู่ไฟล์รูปในเครื่อง
    const filename = selectedUri.split('/').pop() || `pet_${Date.now()}.jpg`; // ชื่อไฟล์รูป
    const match = /\.(\w+)$/.exec(filename);
    const ext = match ? match[1].toLowerCase() : 'jpg'; // นามสกุลไฟล์
    const type = ext === 'png' ? 'image/png' : 'image/jpeg'; // ประเภท MIME ของรูป

    setUploadingImage(true); // เปิดสถานะกำลังอัปโหลดรูป
    try {
      const ownerString = await SecureStore.getItemAsync('pet_owners');
      const owner = JSON.parse(ownerString);
      const ownerId = owner.pet_owner_id ?? owner.pet_owners_id;

      const formData = new FormData(); // สร้าง FormData สำหรับส่งไฟล์รูป
      formData.append('pet_owner_id', String(ownerId));
      formData.append('pet_image', { uri: selectedUri, name: filename, type: type });

      const xhr = new XMLHttpRequest(); // ส่งข้อมูลผ่าน XMLHttpRequest
      xhr.open('PUT', `${API_URL}/pets/${pet.pet_id}`);
      xhr.setRequestHeader('Accept', 'application/json');

      xhr.onload = () => {
        setUploadingImage(false); // ปิดสถานะกำลังอัปโหลด
        try {
          const resJson = JSON.parse(xhr.responseText);
          if (xhr.status === 200) { // ถ้าอัปโหลดสำเร็จ
            Alert.alert('สำเร็จ', 'เปลี่ยนรูปโปรไฟล์สัตว์เลี้ยงเรียบร้อยแล้ว');
            setPet(resJson.pet); // อัปเดตรูปใหม่ลง State
          } else {
            Alert.alert('เกิดข้อผิดพลาด', resJson.message || 'ไม่สามารถอัปโหลดรูปภาพได้');
          }
        } catch (e) {
          Alert.alert('เกิดข้อผิดพลาด', 'รูปแบบข้อมูลจากเซิร์ฟเวอร์ไม่ถูกต้อง');
        }
      };

      xhr.onerror = () => {
        setUploadingImage(false);
        Alert.alert('Error', 'ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้');
      };

      xhr.send(formData); // เริ่มส่งคำขออัปโหลด
    } catch (error) {
      console.log('Upload Image Error:', error);
      Alert.alert('Error', 'เกิดข้อผิดพลาดในการเลือกรูปภาพ');
      setUploadingImage(false);
    }
  };

  // ฟังก์ชันยืนยันและรีเซ็ต QR Code ประจำตัวสัตว์เลี้ยง
  const handleResetQr = () => {
    Alert.alert(
      'ยืนยันการรีเซ็ต QR Code',
      'หากรีเซ็ตแล้ว โค้ดเดิมจะไม่สามารถนำมาสแกนดูข้อมูลได้อีก ต้องการสร้างใหม่หรือไม่?',
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'รีเซ็ต',
          style: 'destructive',
          onPress: async () => {
            setIsResettingQr(true); // เปิดสถานะกำลังรีเซ็ต QR
            try {
              const response = await fetch(`${API_URL}/pets/${pet?.pet_id}/reset-qr`, {
                method: 'PUT', // ยิง API สร้างรหัส QR ใหม่
                headers: { 'Content-Type': 'application/json' },
              });

              const result = await response.json();
              if (response.ok) { // ถ้ารีเซ็ตสำเร็จ
                setPet((prev) => ({ ...prev, qr_code: result.qr_code })); // อัปเดตโค้ดใหม่ลง State
                Alert.alert('สำเร็จ', 'สร้างและอัปเดต QR Code ใหม่เรียบร้อยแล้ว');
              } else {
                Alert.alert('เกิดข้อผิดพลาด', result.message || 'ไม่สามารถรีเซ็ตได้');
              }
            } catch (err) {
              console.log('Reset QR Error:', err);
              Alert.alert('Error', 'ไม่สามารถเชื่อมต่อกับเซิร์ฟเวอร์ได้');
            } finally {
              setIsResettingQr(false); // ปิดสถานะกำลังรีเซ็ต QR
            }
          },
        },
      ]
    );
  };

  // แสดงหน้าโหลดข้อมูลถ้ายังดึงข้อมูลครั้งแรกไม่เสร็จ
  if (isLoading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#21445B" />
      </View>
    );
  }

  const cautions = splitCautions(pet?.detail); // แยกข้อความข้อควรระวังหรือโรคประจำตัว

  // ส่วนของ UI
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Feather name="arrow-left" size={24} color="#FFF" />
        </Pressable>
        <Text style={styles.headerTitle}>{pet?.pet_name}</Text>
        <View style={{ width: 24 }} />
      </View>

      {/* Navigation Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'general' && styles.activeTab]}
          onPress={() => setActiveTab('general')}
        >
          <Text style={[styles.tabText, activeTab === 'general' && styles.activeTabText]}>
            ข้อมูลทั่วไป
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'health' && styles.activeTab]}
          onPress={() => setActiveTab('health')}
        >
          <Text style={[styles.tabText, activeTab === 'health' && styles.activeTabText]}>
            ประวัติสุขภาพ
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'qrcode' && styles.activeTab]}
          onPress={() => setActiveTab('qrcode')}
        >
          <Text style={[styles.tabText, activeTab === 'qrcode' && styles.activeTabText]}>
            QR Code
          </Text>
        </TouchableOpacity>
      </View>

      {/* ScrollView หลักพร้อม RefreshControl */}
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#2563EB']}
            tintColor="#20435C"
          />
        }
      >
        {/* แท็บข้อมูลทั่วไป */}
        {activeTab === 'general' && (
          <PetGeneralTab
            pet={pet}
            latestWeight={latestRecordedWeight}
            cautions={cautions}
            upcoming={upcoming}
            uploadingImage={uploadingImage}
            onPickImage={handlePickAndUploadImage}
            navigation={navigation}
          />
        )}

        {/* แท็บประวัติสุขภาพและกราฟ */}
        {activeTab === 'health' && (
          <PetHealthTab
            weightTrend={weightTrend}
            stats={stats}
            history={history}
            navigation={navigation}
          />
        )}

        {/* แท็บแสดง QR Code */}
        {activeTab === 'qrcode' && (
          <PetQrTab
            pet={pet}
            onResetQr={handleResetQr}
            isResettingQr={isResettingQr}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F8FA' }, // พื้นหลังหลัก
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F5F8FA' }, // จัดตัวหมุนกลางจอ
  header: {
    flexDirection: 'row', // จัดเรียงแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    justifyContent: 'space-between', // กระจายซ้าย-กลาง-ขวา
    paddingHorizontal: 16, // ระยะห่างซ้ายขวา
    paddingVertical: 14, // ระยะห่างบนล่าง
    backgroundColor: '#20435C', // สีแถบส่วนหัว
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#FFF' }, // ชื่อสัตว์เลี้ยงบนส่วนหัว
  backBtn: { padding: 4 }, // พื้นที่กดปุ่มย้อนกลับ
  tabContainer: {
    flexDirection: 'row', // จัดวางปุ่มแท็บแนวนอน
    backgroundColor: '#E2E8F0', // พื้นหลังแถบแท็บสีเทาอ่อน
    marginHorizontal: 16, // ระยะห่างขอบซ้ายขวา
    marginTop: 12, // ระยะห่างด้านบน
    marginBottom: 8, // ระยะห่างด้านล่าง
    borderRadius: 25, // มุมโค้งมน
    padding: 3, // ระยะห่างขอบใน
  },
  tab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 20 }, // ปุ่มแท็บแต่ละช่อง
  activeTab: {
    backgroundColor: '#FFF', // พื้นหลังสีขาวเมื่อแท็บถูกเลือก
    shadowColor: '#000', // สีเงา
    shadowOpacity: 0.08, // ความจางเงา
    shadowRadius: 3, // รัศมีเงา
    elevation: 2, // เงาบน Android
  },
  tabText: { fontSize: 13, color: '#64748B', fontWeight: 'bold' }, // ตัวอักษรแท็บปกติ
  activeTabText: { color: '#20435C' }, // ตัวอักษรแท็บที่ถูกเลือก
  content: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 40 }, // ขอบรอบเนื้อหา ScrollView
});