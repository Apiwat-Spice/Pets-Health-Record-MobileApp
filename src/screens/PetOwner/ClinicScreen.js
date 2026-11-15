import React, { useState, useCallback } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator, Alert, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { useFocusEffect } from '@react-navigation/native';
import { API_URL } from '../../config';

import ClinicsTab from './ClinicsTab';
import AppointmentHistoryTab from './AppointmentHistoryTab';

// Component หลักของหน้าข้อมูลคลินิกและประวัติการนัดหมาย
export default function ClinicScreen({ navigation, route }) {
  // State เก็บข้อมูลในหน้าจอ
  const [activeTab, setActiveTab] = useState('clinics'); // เก็บแท็บที่เปิดอยู่ ('clinics' หรือ 'history')
  const [clinics, setClinics] = useState([]); // เก็บข้อมูลคลินิก
  const [history, setHistory] = useState([]); // เก็บรายการประวัติการนัดหมายทั้งหมด
  const [loading, setLoading] = useState(false); // สถานะกำลังโหลดข้อมูลครั้งแรก
  const [refreshing, setRefreshing] = useState(false); // สถานะดึงหน้าจอเพื่อรีเฟรช
  const [selectedFilter, setSelectedFilter] = useState('all'); // ตัวกรองสถานะเริ่มต้นในแท็บประวัติ

  // ตรวจสอบพารามิเตอร์ที่ส่งข้ามหน้ามา (เช่น กดจากแจ้งเตือนหน้า Dashboard)
  React.useEffect(() => {
    if (route.params?.switchTab) { // ถ้ามีการสั่งให้สลับแท็บอัตโนมัติ
      setActiveTab(route.params.switchTab); // เปลี่ยนแท็บตามค่าที่ส่งมา
    }
    if (route.params?.initialFilter) { // ถ้ามีการสั่งให้กรองสถานะเริ่มต้น
      setSelectedFilter(route.params.initialFilter); // ตั้งค่าตัวกรองตามที่ส่งมา
    }
  }, [route.params?.switchTab, route.params?.initialFilter]);

  // โหลดข้อมูลใหม่ทุกครั้งที่เปิดกลับมาหน้านี้
  useFocusEffect(
    useCallback(() => {
      loadData(); // เรียกโหลดข้อมูลทั้งคลินิกและประวัติ
    }, [])
  );

  // ฟังก์ชันโหลดข้อมูลทั้งหมดพร้อมกัน
  const loadData = async () => {
    setLoading(true); // เปิดตัวหมุนโหลดหน้าจอ
    await Promise.all([fetchSingleClinic(), fetchHistory()]); // ดึงข้อมูลคลินิกและประวัติพร้อมกัน
    setLoading(false); // ปิดตัวหมุนโหลดหน้าจอ
  };

  // ฟังก์ชันทำงานเมื่อผู้ใช้ดึงหน้าจอลงเพื่อรีเฟรช
  const onRefresh = async () => {
    setRefreshing(true); // เปิดสถานะกำลังรีเฟรช
    await Promise.all([fetchSingleClinic(), fetchHistory()]); // ดึงข้อมูลทั้งสองส่วนใหม่
    setRefreshing(false); // ปิดสถานะกำลังรีเฟรช
  };

  // ฟังก์ชันดึงข้อมูลรายละเอียดของคลินิก
  const fetchSingleClinic = async () => {
    try {
      const TARGET_CLINIC_ID = 2; // กำหนดรหัสคลินิกหลักที่ต้องการดึงข้อมูล
      const response = await fetch(`${API_URL}/clinics/${TARGET_CLINIC_ID}`); // ยิง API ขอข้อมูลคลินิก
      if (response.ok) { // ถ้าดึงข้อมูลสำเร็จ
        const data = await response.json(); // แปลงผลลัพธ์เป็น JSON
        setClinics([data]); // เก็บข้อมูลคลินิกลง State
      } else {
        setClinics([]); // ถ้าไม่สำเร็จให้ตั้งเป็นอาเรย์ว่าง
      }
    } catch (error) {
      console.log("Fetch Clinic Error:", error); // แสดง Error ใน Console
      setClinics([]); // ล้างข้อมูลเป็นอาเรย์ว่าง
    }
  };

  // ฟังก์ชันดึงประวัติการนัดหมายของผู้ใช้
  const fetchHistory = async () => {
    try {
      const ownerString = await SecureStore.getItemAsync('pet_owners'); // ดึงข้อมูลผู้ใช้ที่ล็อกอินจากเครื่อง
      if (!ownerString) return; // ถ้าไม่มีข้อมูลให้หยุดทำงาน

      const owner = JSON.parse(ownerString); // แปลงข้อมูล JSON String เป็น Object
      const ownerId = owner.pet_owner_id ?? owner.pet_owners_id; // ดึงรหัส ID ของเจ้าของสัตว์เลี้ยง

      const response = await fetch(`${API_URL}/appointments/history/${ownerId}`); // ยิง API ขอประวัติการนัดหมาย
      if (response.ok) { // ถ้าดึงข้อมูลสำเร็จ
        const data = await response.json(); // แปลงผลลัพธ์เป็น JSON
        setHistory(data); // อัปเดตข้อมูลประวัติลง State
      }
    } catch (error) {
      console.log("Fetch History Error", error); // แสดง Error ใน Console
    }
  };

  // ฟังก์ชันกดโทรออกไปยังเบอร์โทรศัพท์ของคลินิก
  const handleCall = (phoneNumber) => {
    if (!phoneNumber) { // เช็คว่าคลินิกมีเบอร์โทรศัพท์ระบุไว้ไหม
      Alert.alert('แจ้งเตือน', 'ยังไม่ได้ระบุหมายเลขโทรศัพท์ติดต่อ'); // แจ้งเตือนถ้าไม่มีเบอร์โทร
      return;
    }
    Linking.openURL(`tel:${phoneNumber}`); // สั่งเปิดแอปโทรศัพท์เพื่อโทรออก
  };

  // ส่วนของ UI
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>ข้อมูลคลินิกและนัดหมาย</Text>
      </View>

      {/* Segmented Tab */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'clinics' && styles.activeTab]}
          onPress={() => setActiveTab('clinics')}
          activeOpacity={0.8}
        >
          <Text style={[styles.tabText, activeTab === 'clinics' && styles.activeTabText]}>ข้อมูลคลินิก</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'history' && styles.activeTab]}
          onPress={() => setActiveTab('history')}
          activeOpacity={0.8}
        >
          <Text style={[styles.tabText, activeTab === 'history' && styles.activeTabText]}>ประวัติการนัดหมาย</Text>
        </TouchableOpacity>
      </View>

      {/* แสดงเนื้อหาตามแท็บที่เลือก */}
      {loading && !refreshing ? (
        <ActivityIndicator size="large" color="#2563EB" style={{ marginTop: 50 }} />
      ) : activeTab === 'clinics' ? (
        <ClinicsTab
          clinics={clinics}
          refreshing={refreshing}
          onRefresh={onRefresh}
          onBookAppointment={(item) => navigation.navigate('BookAppointment', { clinic: item })}
          onCallClinic={handleCall}
        />
      ) : (
        <AppointmentHistoryTab
          history={history}
          selectedFilter={selectedFilter}
          setSelectedFilter={setSelectedFilter}
          refreshing={refreshing}
          onRefresh={onRefresh}
          onViewDetail={(appointmentId) => navigation.navigate('AppointmentDetail', { appointmentId })}
        />
      )}
    </SafeAreaView>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F8FA' }, // พื้นหลังหลัก
  header: {
    backgroundColor: '#20435C', // สีแถบส่วนหัว
    paddingHorizontal: 16, // ระยะห่างซ้ายขวา
    paddingVertical: 14, // ระยะห่างบนล่าง
    alignItems: 'center', // จัดข้อความกึ่งกลางแนวนอน
  },
  headerTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold' }, // ตัวอักษรหัวข้อ

  tabContainer: {
    flexDirection: 'row', // จัดวางปุ่มแท็บแนวนอน
    backgroundColor: '#E2E8F0', // พื้นหลังแถบแท็บสีเทาอ่อน
    marginHorizontal: 16, // ระยะห่างขอบซ้ายขวา
    marginTop: 12, // ระยะห่างด้านบน
    marginBottom: 8, // ระยะห่างด้านล่าง
    borderRadius: 25, // มุมโค้งมน
    padding: 3, // ระยะห่างขอบใน
  },
  tab: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 20 }, // ปุ่มแท็บแต่ละฝั่ง
  activeTab: {
    backgroundColor: '#FFFFFF', // พื้นหลังสีขาวเมื่อแท็บถูกเลือก
    shadowColor: '#000', // สีเงา
    shadowOpacity: 0.08, // ความจางเงา
    shadowRadius: 3, // รัศมีเงา
    elevation: 2, // เงาบน Android
  },
  tabText: { fontSize: 13, color: '#64748B', fontWeight: 'bold' }, // ตัวอักษรแท็บปกติ
  activeTabText: { color: '#20435C' } // ตัวอักษรแท็บที่ถูกเลือก
});