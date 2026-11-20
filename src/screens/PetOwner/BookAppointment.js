import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Pressable,
  Alert,
  ActivityIndicator,
  Platform,
  Modal,
  FlatList,
  Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import DateTimePicker from '@react-native-community/datetimepicker';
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

// ฟังก์ชันแปลง Date Object เป็นข้อความ YYYY-MM-DD ตามเวลาท้องถิ่น
const getLocalDateString = (d = new Date()) => {
  const year = d.getFullYear(); // ดึงปี ค.ศ.
  const month = String(d.getMonth() + 1).padStart(2, '0'); // ดึงเดือนและเติม 0 ด้านหน้าให้ครบ 2 หลัก
  const day = String(d.getDate()).padStart(2, '0'); // ดึงวันที่และเติม 0 ด้านหน้าให้ครบ 2 หลัก
  return `${year}-${month}-${day}`; // คืนค่า YYYY-MM-DD
};

// Component หลักของหน้าจองนัดหมายคลินิก
export default function BookAppointment({ navigation, route }) {
  // State เก็บข้อมูลในหน้าจอ
  const { clinic: initialClinic } = route.params || {}; // รับข้อมูลคลินิกที่ส่งมาจากหน้าก่อนหน้า
  const [clinic, setClinic] = useState(initialClinic); // เก็บข้อมูลรายละเอียดคลินิก

  const [petModalVisible, setPetModalVisible] = useState(false); // สถานะเปิด/ปิด Modal เลือกสัตว์เลี้ยง
  const [petValue, setPetValue] = useState(null); // เก็บ ID สัตว์เลี้ยงที่เลือก
  const [petItems, setPetItems] = useState([]); // เก็บรายการสัตว์เลี้ยงทั้งหมดของผู้ใช้
  const [loadingPets, setLoadingPets] = useState(true); // สถานะกำลังโหลดรายชื่อสัตว์เลี้ยง

  const [titleModalVisible, setTitleModalVisible] = useState(false); // สถานะเปิด/ปิด Modal เลือกหัวข้อนัดหมาย
  const [titleValue, setTitleValue] = useState(null); // เก็บค่าหัวข้อนัดหมายที่เลือก

  // 4 บริการหลักของสัตวแพทย์
  const [titleItems] = useState([
    { label: 'ตรวจสุขภาพประจำปี (Health Checkup)', value: 'Health Checkup' },
    { label: 'ฉีดวัคซีน (Vaccination)', value: 'Vaccination' },
    { label: 'ตรวจรักษาอาการป่วย (Sick Visit / Consultation)', value: 'Sick Visit / Consultation' },
    { label: 'ทำหมัน (Spay / Neuter)', value: 'Spay / Neuter' },
  ]);

  const [note, setNote] = useState(''); // เก็บรายละเอียดอาการเพิ่มเติม
  const [loading, setLoading] = useState(false); // สถานะกำลังส่งข้อมูลการจอง
  const [imageError, setImageError] = useState(false); // สถานะหากโหลดรูปโปรไฟล์คลินิกไม่สำเร็จ

  const todayStr = getLocalDateString(); // วันที่ปัจจุบันในรูปแบบ YYYY-MM-DD
  const [dateText, setDateText] = useState(todayStr); // เก็บวันที่นัดหมายที่เลือก
  const [dateObj, setDateObj] = useState(new Date()); // เก็บออบเจกต์วันที่สำหรับ DateTimePicker
  const [showDatePicker, setShowDatePicker] = useState(false); // สถานะเปิด/ปิดปฏิทินเลือกวันที่

  const [timeText, setTimeText] = useState(''); // เก็บช่วงเวลาที่เลือกจอง
  const [availableTimeSlots, setAvailableTimeSlots] = useState([]); // เก็บช่วงเวลาทั้งหมดที่คลินิกเปิดให้บริการ
  const [bookedTimes, setBookedTimes] = useState([]); // เก็บช่วงเวลาที่คิวเต็มแล้วทั้งหมด

  // State สำหรับการเลือกและเช็กคิวสัตวแพทย์
  const [vetsList, setVetsList] = useState([]); // เก็บรายชื่อสัตวแพทย์ทั้งหมด
  const [dayAppointments, setDayAppointments] = useState([]); // เก็บรายการนัดหมายทั้งหมดของวันที่เลือก
  const [vetValue, setVetValue] = useState(null); // เก็บ vet_id ที่เลือก (null = ไม่ระบุสัตวแพทย์)
  const [vetModalVisible, setVetModalVisible] = useState(false); // สถานะเปิด/ปิด Modal เลือกสัตวแพทย์

  // ฟังก์ชันสร้างช่วงเวลาทีละ 30 นาทีตามเวลาเปิด-ปิดของคลินิก
  const generateTimeSlots = (openTimeStr, closeTimeStr) => {
    let startHour = 9; // ชั่วโมงเปิดเริ่มต้น (ค่าสำรอง 09:00)
    let endHour = 18; // ชั่วโมงปิดเริ่มต้น (ค่าสำรอง 18:00)
    if (openTimeStr) startHour = parseInt(openTimeStr.split(':')[0], 10); // แปลงชั่วโมงเปิดคลินิก
    if (closeTimeStr) endHour = parseInt(closeTimeStr.split(':')[0], 10); // แปลงชั่วโมงปิดคลินิก

    const slots = []; // อาเรย์เก็บตัวเลือกช่วงเวลา
    for (let h = startHour; h < endHour; h++) { // วนลูปสร้างเวลาทีละ 30 นาที
      const hourStr = h.toString().padStart(2, '0');
      slots.push(`${hourStr}:00`); // รอบต้นชั่วโมง
      slots.push(`${hourStr}:30`); // รอบครึ่งชั่วโมง
    }
    slots.push(`${endHour.toString().padStart(2, '0')}:00`); // เพิ่มรอบเวลาปิดคลินิก
    setAvailableTimeSlots(slots); // บันทึกรายการช่วงเวลาลง State
  };

  // ฟังก์ชันตรวจสอบช่วงเวลาที่คิวเต็มและดึงข้อมูลคิวสัตวแพทย์ในวันที่เลือก
  const fetchBookedSlots = async (selectedDate, clinicId) => {
    try {
      const response = await fetch(`${API_URL}/appointments/clinic/${clinicId}/date/${selectedDate}`); // ยิง API ขอรายการนัดหมายและสัตวแพทย์ของวันนั้น
      if (response.ok) {
        const data = await response.json(); // แปลงผลลัพธ์เป็น JSON
        const vets = data.vets || [];
        const appts = data.appointments || [];

        setVetsList(vets); // บันทึกรายชื่อสัตวแพทย์ทั้งหมด
        setDayAppointments(appts); // บันทึกรายการจองทั้งหมดของวันนั้น

        const vetsLimit = data.totalVets || (vets.length > 0 ? vets.length : 1); // จำนวนสัตวแพทย์ที่รับเคสได้พร้อมกัน
        const timeCounts = {}; // ตัวแปรนับจำนวนคิวรวมในแต่ละช่วงเวลา
        appts.forEach(a => { // วนลูปนับคิวที่มีการจองแล้ว
          if (a.appointment_time) {
            const timeSlot = a.appointment_time.substring(0, 5); // ตัดเอาเฉพาะ HH:MM
            timeCounts[timeSlot] = (timeCounts[timeSlot] || 0) + 1;
          }
        });

        const fullyBooked = []; // อาเรย์เก็บช่วงเวลาที่คิวเต็มแล้วทั้งหมด
        Object.keys(timeCounts).forEach(slot => { // เช็คว่าช่วงเวลาไหนคิวครบตามจำนวนสัตวแพทย์แล้ว
          if (timeCounts[slot] >= vetsLimit) fullyBooked.push(slot);
        });

        setBookedTimes(fullyBooked); // อัปเดตช่วงเวลาที่เต็มแล้วลง State
      } else {
        setBookedTimes([]); // ถ้าดึงข้อมูลไม่สำเร็จให้ล้างรายการคิวเต็ม
        setDayAppointments([]);
      }
    } catch (error) {
      console.log("Fetch booked slots error:", error); // แสดง Error ใน Console
      setBookedTimes([]);
      setDayAppointments([]);
    }
  };

  // ฟังก์ชันเช็กว่าสัตวแพทย์ท่านนี้ถูกเลือกจนเต็ม ณ วันและเวลาที่เลือกหรือยัง
  const isVetFullAtSlot = (vetId, targetSlot = timeText) => {
    if (!targetSlot) return false;

    // กรองเฉพาะคิวในวันที่เลือกที่ตรงกับช่วงเวลา targetSlot
    const slotAppts = dayAppointments.filter(
      (a) => a.appointment_time && a.appointment_time.substring(0, 5) === targetSlot
    );

    // 1. ถ้าจำนวนคิวรวมในเวลานั้นครบตามจำนวนสัตวแพทย์ทั้งหมดแล้ว ถือว่าเต็มทุกคน
    const totalVetsCount = vetsList.length > 0 ? vetsList.length : 1;
    if (slotAppts.length >= totalVetsCount) return true;

    // 2. เช็กว่าสัตวแพทย์คนนี้ถูกจองไปแล้วในเวลานั้นหรือไม่ (1 คนรับได้ 1 เคสต่อช่วงเวลา)
    return slotAppts.some(
      (a) => a.vet_id !== null && String(a.vet_id) === String(vetId)
    );
  };

  // โหลดข้อมูลคลินิกและรายชื่อสัตว์เลี้ยงของผู้ใช้เมื่อเปิดหน้านี้
  useEffect(() => {
    const fetchClinicAndPets = async () => {
      try {
        const clinicId = initialClinic?.clinic_id || 2; // ดึงรหัสคลินิก
        const clinicRes = await fetch(`${API_URL}/clinics/${clinicId}`); // ยิง API ขอข้อมูลล่าสุดของคลินิก
        let currentClinic = initialClinic;
        if (clinicRes.ok) {
          currentClinic = await clinicRes.json(); // แปลงข้อมูลคลินิกเป็น JSON
          setClinic(currentClinic); // อัปเดตข้อมูลคลินิกลง State
        }

        generateTimeSlots(currentClinic?.open_time, currentClinic?.close_time); // สร้างช่วงเวลาเปิดทำการ
        fetchBookedSlots(todayStr, clinicId); // เช็กคิวว่างของวันนี้

        const petOwnerData = await SecureStore.getItemAsync("pet_owners"); // ดึงข้อมูลผู้ใช้จากเครื่อง
        if (petOwnerData) {
          const owner = JSON.parse(petOwnerData); // แปลง JSON String เป็น Object
          const ownerId = owner.pet_owner_id ?? owner.pet_owners_id; // ดึงรหัสเจ้าของสัตว์เลี้ยง

          const response = await fetch(`${API_URL}/pets/owner/${ownerId}`); // ยิง API ขอรายชื่อสัตว์เลี้ยงทั้งหมด
          if (response.ok) {
            const myPets = await response.json(); // แปลงผลลัพธ์เป็น JSON
            if (myPets.length > 0) {
              const dropdownData = myPets.map(pet => ({ // จัดรูปแบบข้อมูลสำหรับแสดงใน Modal เลือกสัตว์เลี้ยง
                label: `${pet.pet_name} (${pet.animal_type || 'สัตว์เลี้ยง'})`,
                value: pet.pet_id,
                image: pet.pet_image_url || null,
              }));
              setPetItems(dropdownData); // บันทึกรายการสัตว์เลี้ยงลง State
            }
          }
        }
      } catch (error) {
        console.log("Fetch error:", error); // แสดง Error ใน Console
        generateTimeSlots('09:00:00', '18:00:00'); // สร้างช่วงเวลาสำรองกรณีเกิดข้อผิดพลาด
      } finally {
        setLoadingPets(false); // ปิดตัวหมุนโหลดรายชื่อสัตว์เลี้ยง
      }
    };

    fetchClinicAndPets(); // เรียกใช้งานฟังก์ชันโหลดข้อมูล
  }, [initialClinic]);

  // ฟังก์ชันทำงานเมื่อผู้ใช้เลือกวันที่ใหม่จากปฏิทิน
  const onChangeDate = (event, selectedDate) => {
    setShowDatePicker(Platform.OS === 'ios'); // ปิดปฏิทินอัตโนมัติบน Android
    if (selectedDate) {
      setDateObj(selectedDate); // อัปเดตออบเจกต์วันที่
      const formattedDate = getLocalDateString(selectedDate); // แปลงวันที่เป็น YYYY-MM-DD
      setDateText(formattedDate); // อัปเดตข้อความวันที่ที่เลือก
      setTimeText(''); // ล้างช่วงเวลาที่เลือกไว้เดิม
      setVetValue(null); // ล้างสัตวแพทย์ที่เลือกไว้เดิม
      const clinicId = clinic?.clinic_id || 2; // ดึงรหัสคลินิก
      fetchBookedSlots(formattedDate, clinicId); // โหลดเช็กคิวว่างของวันที่เลือกใหม่
    }
  };

  // ฟังก์ชันทำงานเมื่อผู้ใช้กดเลือกช่วงเวลา
  const handleSelectTimeSlot = (slot) => {
    setTimeText(slot);
    // ถ้ามีการเลือกสัตวแพทย์ไว้ก่อนหน้า และสัตวแพทย์คนนั้นเต็มในเวลาใหม่ ให้รีเซ็ตการเลือกสัตวแพทย์
    if (vetValue && isVetFullAtSlot(vetValue, slot)) {
      setVetValue(null);
      Alert.alert('แจ้งเตือน', 'สัตวแพทย์ที่เลือกไว้ก่อนหน้าถูกจองเต็มในเวลานี้แล้ว กรุณาเลือกสัตวแพทย์ใหม่อีกครั้ง');
    }
  };

  // ฟังก์ชันเปิด Modal เลือกสัตวแพทย์ (ต้องเลือกช่วงเวลาก่อน)
  const handleOpenVetModal = () => {
    if (!timeText) {
      Alert.alert('แจ้งเตือน', 'กรุณาเลือกช่วงเวลาที่ต้องการก่อน เพื่อตรวจสอบคิวว่างของสัตวแพทย์');
      return;
    }
    setVetModalVisible(true);
  };

  // ฟังก์ชันตรวจสอบข้อมูลและส่งคำขอสร้างการนัดหมาย
  const handleBook = async () => {
    if (!petValue || !titleValue || !dateText || !timeText) { // เช็คว่าเลือกข้อมูลครบทุกช่องไหม
      return Alert.alert('แจ้งเตือน', 'กรุณากรอกข้อมูล วันที่ และเลือกช่วงเวลาให้ครบถ้วน'); // แจ้งเตือนถ้ายังกรอกไม่ครบ
    }

    // ตรวจสอบซ้ำอีกครั้งก่อนส่งคำขอ
    if (vetValue && isVetFullAtSlot(vetValue, timeText)) {
      setVetValue(null);
      return Alert.alert('คิวเต็มแล้ว', 'สัตวแพทย์ท่านนี้ถูกจองเต็ม ณ เวลานี้แล้ว กรุณาเลือกสัตวแพทย์ท่านอื่น');
    }

    const formattedTime = timeText.length === 5 ? `${timeText}:00` : timeText; // เติมวินาที :00 ให้ครบ HH:MM:SS
    setLoading(true); // เปิดตัวหมุนกำลังส่งข้อมูล

    try {
      const response = await fetch(`${API_URL}/appointments`, { // ยิง API สร้างการนัดหมายใหม่
        method: 'POST', // ใช้เมธอด POST
        headers: { 'Content-Type': 'application/json' }, // ระบุประเภทข้อมูล JSON
        body: JSON.stringify({ // แนบข้อมูลการนัดหมายทั้งหมด
          pet_id: petValue, // รหัสสัตว์เลี้ยง
          vet_id: vetValue || null, // รหัสสัตวแพทย์ที่เลือก (null หากไม่ระบุ)
          clinic_id: clinic?.clinic_id || 2, // รหัสคลินิก
          appointment_date: dateText, // วันที่นัดหมาย
          appointment_time: formattedTime, // เวลานัดหมาย
          type: 'Appointment', // ประเภทการนัดหมายผ่านแอป
          title: titleValue, // หัวข้อบริการที่เลือก
          detail: note, // รายละเอียดอาการเพิ่มเติม
          status: 'pending' // ตั้งสถานะเริ่มต้นเป็นรอยืนยัน
        })
      });

      const result = await response.json(); // อ่านผลลัพธ์จากเซิร์ฟเวอร์

      if (response.ok) { // ถ้าส่งคำขอสำเร็จ
        Alert.alert('สำเร็จ', 'ส่งคำขอสร้างการนัดหมายเรียบร้อยแล้ว', [
          { text: 'ตกลง', onPress: () => navigation.goBack() } // กลับไปยังหน้าก่อนหน้า
        ]);
      } else if (response.status === 409) {
        // กรณีมีผู้ใช้อื่นกดจองตัดหน้าไปก่อนเสี้ยววินาที
        Alert.alert('คิวเต็มแล้ว', result.message || 'สัตวแพทย์หรือช่วงเวลานี้ถูกจองเต็มแล้ว');
        const clinicId = clinic?.clinic_id || 2;
        setVetValue(null);
        fetchBookedSlots(dateText, clinicId); // รีเฟรชสถานะคิวว่างใหม่ทันที
      } else {
        Alert.alert('เกิดข้อผิดพลาด', result.message || 'ไม่สามารถสร้างการนัดหมายได้');
      }
    } catch (error) {
      Alert.alert('Error', `ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้`); // แจ้งเตือนกรณีเชื่อมต่อไม่ได้
    } finally {
      setLoading(false); // ปิดตัวหมุนกำลังโหลด
    }
  };

  const selectedPet = petItems.find(i => i.value === petValue); // ค้นหาข้อมูลสัตว์เลี้ยงที่กำลังถูกเลือก
  const selectedTitleLabel = titleItems.find(i => i.value === titleValue)?.label; // ค้นหาชื่อหัวข้อบริการที่กำลังถูกเลือก
  const selectedVet = vetsList.find(v => String(v.vet_id) === String(vetValue)); // ค้นหาข้อมูลสัตวแพทย์ที่กำลังถูกเลือก
  const selectedVetLabel = selectedVet
    ? `${selectedVet.first_name} ${selectedVet.last_name || ''}`.trim()
    : 'ไม่ระบุสัตวแพทย์ (ให้คลินิกจัดคิวให้)';

  // ส่วนของ UI
  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
          <Feather name="arrow-left" size={22} color="#FFF" />
        </Pressable>
        <Text style={styles.headerTitle}>นัดหมายคลินิก</Text>
        <View style={{ width: 22 }} />
      </View>

      {/* Clinic Bar */}
      <View style={styles.clinicBar}>
        {clinic?.profile_image_url && !imageError ? (
          <Image
            source={{ uri: clinic.profile_image_url }}
            style={styles.clinicAvatar}
            onError={() => setImageError(true)}
          />
        ) : (
          <View style={styles.clinicPlaceholder}>
            <MaterialCommunityIcons name="hospital-building" size={20} color="#2C4A6F" />
          </View>
        )}
        <View style={styles.clinicInfoContainer}>
          <Text style={styles.clinicName}>{clinic?.clinic_name || 'คลินิกรักษาสัตว์'}</Text>
          <View style={styles.clinicTimeRow}>
            <Feather name="clock" size={12} color="#64748B" style={{ marginRight: 4 }} />
            <Text style={styles.clinicTimeSub}>
              เวลาทำการ: {clinic?.open_time ? clinic.open_time.substring(0, 5) : '09:00'} - {clinic?.close_time ? clinic.close_time.substring(0, 5) : '18:00'} น.
            </Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.formContainer} showsVerticalScrollIndicator={false}>
        {/* ส่วนเลือกสัตว์เลี้ยง */}
        <Text style={styles.label}>เลือกสัตว์เลี้ยง</Text>
        {loadingPets ? (
          <ActivityIndicator color="#2C4A6F" style={{ marginVertical: 15 }} />
        ) : (
          <TouchableOpacity style={styles.pickerWrapper} onPress={() => setPetModalVisible(true)} activeOpacity={0.8}>
            {selectedPet?.image ? (
              <Image source={{ uri: selectedPet.image }} style={styles.selectedPetAvatar} />
            ) : (
              <MaterialCommunityIcons name="paw" size={18} color="#2C4A6F" style={styles.leftIcon} />
            )}
            <Text style={petValue ? styles.pickerTextValue : styles.pickerTextPlaceholder}>
              {petValue ? selectedPet?.label : "-- เลือกสัตว์เลี้ยงของคุณ --"}
            </Text>
            <Feather name="chevron-down" size={18} color="#94A3B8" />
          </TouchableOpacity>
        )}

        {/* ส่วนเลือกหัวข้อนัดหมาย */}
        <Text style={styles.label}>หัวข้อนัดหมาย</Text>
        <TouchableOpacity style={styles.pickerWrapper} onPress={() => setTitleModalVisible(true)} activeOpacity={0.8}>
          <Feather name="list" size={18} color="#2C4A6F" style={styles.leftIcon} />
          <Text style={titleValue ? styles.pickerTextValue : styles.pickerTextPlaceholder}>
            {titleValue ? selectedTitleLabel : "-- เลือกหัวข้อนัดหมาย --"}
          </Text>
          <Feather name="chevron-down" size={18} color="#94A3B8" />
        </TouchableOpacity>

        {/* ส่วนเลือกวันที่นัดหมาย */}
        <Text style={styles.label}>วันที่นัดหมาย</Text>
        <TouchableOpacity style={styles.pickerWrapper} onPress={() => setShowDatePicker(true)} activeOpacity={0.8}>
          <Feather name="calendar" size={18} color="#2C4A6F" style={styles.leftIcon} />
          <Text style={dateText ? styles.pickerTextValue : styles.pickerTextPlaceholder}>
            {dateText ? `วันที่เลือก: ${formatThaiDate(dateText)}` : "แตะเพื่อเลือกวันที่นัดหมาย"}
          </Text>
          <Feather name="chevron-down" size={18} color="#94A3B8" />
        </TouchableOpacity>

        {/* ตัวเลือกปฏิทิน (DateTimePicker) */}
        {showDatePicker && (
          <DateTimePicker
            value={dateObj}
            mode="date"
            display="default"
            onChange={onChangeDate}
            minimumDate={new Date()}
          />
        )}

        {/* ส่วนเลือกช่วงเวลานัดหมาย */}
        <Text style={styles.label}>ช่วงเวลาที่ต้องการ (เวลาทำการคลินิก)</Text>
        <View style={styles.timeSlotsContainer}>
          {availableTimeSlots.map((slot) => {
            const isSelected = timeText === slot; // เช็คว่าช่วงเวลานี้ถูกเลือกอยู่ไหม
            const isBooked = bookedTimes.includes(slot); // เช็คว่าช่วงเวลานี้คิวเต็มแล้วหรือยัง

            return (
              <TouchableOpacity
                key={slot}
                style={[
                  styles.timeSlotChip,
                  isSelected && styles.timeSlotChipSelected,
                  isBooked && styles.timeSlotChipDisabled
                ]}
                onPress={() => !isBooked && handleSelectTimeSlot(slot)}
                disabled={isBooked}
                activeOpacity={0.8}
              >
                <Feather
                  name="clock"
                  size={13}
                  color={isSelected ? '#FFF' : isBooked ? '#CBD5E1' : '#2C4A6F'}
                  style={{ marginRight: 5 }}
                />
                <Text style={[
                  styles.timeSlotText,
                  isSelected && styles.timeSlotTextSelected,
                  isBooked && styles.timeSlotTextDisabled
                ]}>
                  {slot} {isBooked ? '(เต็ม)' : 'น.'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ส่วนเลือกสัตวแพทย์ (เช็กสถานะว่าง/เต็ม ณ ช่วงเวลาที่เลือก) */}
        <Text style={styles.label}>เลือกสัตวแพทย์ (ไม่บังคับ)</Text>
        <TouchableOpacity
          style={[styles.pickerWrapper, !timeText && styles.pickerWrapperDisabled]}
          onPress={handleOpenVetModal}
          activeOpacity={0.8}
        >
          {selectedVet?.profile_image_url ? (
            <Image source={{ uri: selectedVet.profile_image_url }} style={styles.selectedPetAvatar} />
          ) : (
            <Feather name="user-check" size={18} color={timeText ? "#2C4A6F" : "#94A3B8"} style={styles.leftIcon} />
          )}
          <Text style={timeText ? styles.pickerTextValue : styles.pickerTextPlaceholder} numberOfLines={1}>
            {timeText ? selectedVetLabel : "-- กรุณาเลือกช่วงเวลาก่อน --"}
          </Text>
          <Feather name="chevron-down" size={18} color="#94A3B8" />
        </TouchableOpacity>

        {/* ช่องกรอกรายละเอียดอาการเพิ่มเติม */}
        <Text style={styles.label}>รายละเอียดอาการเพิ่มเติม</Text>
        <View style={styles.textAreaWrapper}>
          <TextInput
            style={styles.textArea}
            placeholder="ระบุอาการเบื้องต้น หรือข้อมูลเพิ่มเติม..."
            placeholderTextColor="#94A3B8"
            value={note}
            onChangeText={setNote}
            multiline
            numberOfLines={4}
          />
        </View>

        {/* การ์ดคำแนะนำก่อนเข้ารับบริการ */}
        <View style={styles.noticeCard}>
          <View style={styles.noticeHeader}>
            <Feather name="info" size={16} color="#0284C7" style={{ marginRight: 6 }} />
            <Text style={styles.noticeTitle}>คำแนะนำก่อนเข้ารับบริการ</Text>
          </View>
          <Text style={styles.noticeText}>
            • กรุณามาถึงคลินิกเพื่อ <Text style={styles.boldText}>เช็กอินยืนยันคิวก่อนเวลานัดอย่างน้อย 30 นาที</Text>{"\n"}
            • หากมาถึงหลังเวลานัดหมาย คลินิกขออนุญาตจัดลำดับคิวเป็น <Text style={styles.boldText}>Walk-in</Text> เพื่อการให้บริการที่ตรงเวลาสำหรับเคสถัดไป
          </Text>
        </View>

        <Text style={styles.footerText}>ทางคลินิกจะตรวจสอบและอนุมัติคำขอของคุณภายหลัง</Text>
      </ScrollView>

      {/* Modal สัตว์เลี้ยง */}
      <Modal visible={petModalVisible} transparent animationType="fade" onRequestClose={() => setPetModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitleText}>เลือกสัตว์เลี้ยงของคุณ</Text>
              <TouchableOpacity onPress={() => setPetModalVisible(false)}>
                <Feather name="x" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={petItems}
              keyExtractor={(item) => item.value.toString()}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.modalItem, petValue === item.value && styles.modalItemSelected]}
                  onPress={() => {
                    setPetValue(item.value);
                    setPetModalVisible(false);
                  }}
                >
                  <View style={styles.petItemRow}>
                    {item.image ? (
                      <Image source={{ uri: item.image }} style={styles.modalPetAvatar} />
                    ) : (
                      <View style={styles.modalPetPlaceholder}>
                        <MaterialCommunityIcons name="paw" size={16} color="#2C4A6F" />
                      </View>
                    )}
                    <Text style={[styles.modalItemText, petValue === item.value && styles.modalItemTextSelected]}>
                      {item.label}
                    </Text>
                  </View>
                  {petValue === item.value && <Feather name="check" size={18} color="#2C4A6F" />}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Modal หัวข้อ */}
      <Modal visible={titleModalVisible} transparent animationType="fade" onRequestClose={() => setTitleModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitleText}>เลือกหัวข้อนัดหมาย</Text>
              <TouchableOpacity onPress={() => setTitleModalVisible(false)}>
                <Feather name="x" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={titleItems}
              keyExtractor={(item) => item.value}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.modalItem, titleValue === item.value && styles.modalItemSelected]}
                  onPress={() => {
                    setTitleValue(item.value);
                    setTitleModalVisible(false);
                  }}
                >
                  <Text style={[styles.modalItemText, titleValue === item.value && styles.modalItemTextSelected]}>
                    {item.label}
                  </Text>
                  {titleValue === item.value && <Feather name="check" size={18} color="#2C4A6F" />}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Modal เลือกสัตวแพทย์ (แสดงสถานะว่าง / เต็มแล้ว ณ เวลานั้น) */}
      <Modal visible={vetModalVisible} transparent animationType="fade" onRequestClose={() => setVetModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitleText}>เลือกสัตวแพทย์</Text>
                <Text style={styles.modalSubTitleText}>
                  วันที่ {formatThaiDate(dateText)} เวลา {timeText} น.
                </Text>
              </View>
              <TouchableOpacity onPress={() => setVetModalVisible(false)}>
                <Feather name="x" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* ตัวเลือกไม่ระบุสัตวแพทย์ */}
              <TouchableOpacity
                style={[styles.modalItem, vetValue === null && styles.modalItemSelected]}
                onPress={() => {
                  setVetValue(null);
                  setVetModalVisible(false);
                }}
              >
                <View style={styles.petItemRow}>
                  <View style={styles.modalPetPlaceholder}>
                    <Feather name="users" size={16} color="#2C4A6F" />
                  </View>
                  <Text style={[styles.modalItemText, vetValue === null && styles.modalItemTextSelected]}>
                    ไม่ระบุสัตวแพทย์ (ให้คลินิกจัดคิวให้)
                  </Text>
                </View>
                {vetValue === null && <Feather name="check" size={18} color="#2C4A6F" />}
              </TouchableOpacity>

              {/* รายชื่อสัตวแพทย์แต่ละคนพร้อมสถานะว่าง/เต็ม */}
              {vetsList.map((vet) => {
                const isFull = isVetFullAtSlot(vet.vet_id, timeText); // เช็กว่าสัตวแพทย์ท่านนี้เต็ม ณ เวลานี้หรือไม่
                const isSelected = String(vetValue) === String(vet.vet_id);
                const fullName = `${vet.first_name} ${vet.last_name || ''}`.trim();

                return (
                  <TouchableOpacity
                    key={vet.vet_id.toString()}
                    disabled={isFull} // ปิดการกดเลือกหากสัตวแพทย์ถูกจองเต็มแล้ว
                    style={[
                      styles.modalItem,
                      isSelected && styles.modalItemSelected,
                      isFull && styles.modalItemDisabled
                    ]}
                    onPress={() => {
                      setVetValue(vet.vet_id);
                      setVetModalVisible(false);
                    }}
                  >
                    <View style={[styles.petItemRow, { flex: 1, marginRight: 8 }]}>
                      {vet.profile_image_url ? (
                        <Image
                          source={{ uri: vet.profile_image_url }}
                          style={[styles.modalPetAvatar, isFull && { opacity: 0.5 }]}
                        />
                      ) : (
                        <View style={styles.modalPetPlaceholder}>
                          <Feather name="user" size={16} color={isFull ? "#94A3B8" : "#2C4A6F"} />
                        </View>
                      )}
                      <Text
                        style={[
                          styles.modalItemText,
                          isSelected && styles.modalItemTextSelected,
                          isFull && styles.modalItemTextDisabled
                        ]}
                        numberOfLines={1}
                      >
                        {fullName}
                      </Text>
                    </View>

                    {/* ป้ายแสดงสถานะ ว่าง / เต็มแล้ว */}
                    <View style={styles.vetStatusRight}>
                      <View style={[styles.vetStatusBadge, isFull ? styles.vetBadgeFull : styles.vetBadgeAvailable]}>
                        <Text style={[styles.vetStatusText, isFull ? styles.vetTextFull : styles.vetTextAvailable]}>
                          {isFull ? 'เต็มแล้ว' : 'ว่าง'}
                        </Text>
                      </View>
                      {isSelected && !isFull && (
                        <Feather name="check" size={18} color="#2C4A6F" style={{ marginLeft: 6 }} />
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* แถบปุ่มยืนยันการนัดหมายด้านล่าง */}
      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.confirmButton} onPress={handleBook} disabled={loading} activeOpacity={0.85}>
          {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.confirmButtonText}>ยืนยันการนัดหมาย</Text>}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F4F8FB' }, // พื้นหลังหลัก
  header: { backgroundColor: '#20435C', paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, // แถบส่วนหัว
  backButton: { padding: 4 }, // พื้นที่กดปุ่มย้อนกลับ
  headerTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold' }, // ตัวอักษรหัวข้อ

  clinicBar: { backgroundColor: '#FFFFFF', padding: 14, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#E2EBF2' }, // แถบข้อมูลคลินิกด้านบน
  clinicAvatar: { width: 40, height: 40, borderRadius: 20, marginRight: 12, borderWidth: 1, borderColor: '#96B9D7' }, // รูปโปรไฟล์คลินิก
  clinicPlaceholder: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#EBF3FA', justifyContent: 'center', alignItems: 'center', marginRight: 12 }, // ไอคอนแทนรูปคลินิก
  clinicInfoContainer: { flex: 1 }, // กล่องชื่อและเวลาทำการคลินิก
  clinicName: { color: '#1E3A5F', fontSize: 15, fontWeight: 'bold' }, // ชื่อคลินิก
  clinicTimeRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 }, // แถวเวลาทำการ
  clinicTimeSub: { color: '#64748B', fontSize: 12 }, // ข้อความเวลาทำการ

  formContainer: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 }, // ระยะห่างรอบฟอร์ม
  label: { fontSize: 13, fontWeight: 'bold', color: '#1E3A5F', marginBottom: 6, marginTop: 12 }, // หัวข้อช่องกรอก

  pickerWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 14, backgroundColor: '#FFF', height: 48 }, // ปุ่มกดเปิดตัวเลือก
  pickerWrapperDisabled: { backgroundColor: '#F8FAFC', borderColor: '#E2E8F0' }, // ปุ่มตัวเลือกตอนยังไม่พร้อมกด
  pickerTextPlaceholder: { flex: 1, color: '#94A3B8', fontSize: 14, marginLeft: 6 }, // ข้อความตัวอย่างตอนยังไม่เลือก
  pickerTextValue: { flex: 1, color: '#1E293B', fontWeight: 'bold', fontSize: 14, marginLeft: 6 }, // ข้อความค่าที่เลือกแล้ว
  leftIcon: { marginRight: 4 }, // ไอคอนด้านซ้ายของตัวเลือก
  selectedPetAvatar: { width: 26, height: 26, borderRadius: 13, marginRight: 6 }, // รูปสัตว์เลี้ยง/สัตวแพทย์ที่เลือก

  timeSlotsContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }, // ตารางจัดเรียงปุ่มช่วงเวลา
  timeSlotChip: { width: '31%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, backgroundColor: '#FFF', marginBottom: 8 }, // ปุ่มช่วงเวลาปกติ
  timeSlotChipSelected: { backgroundColor: '#2C4A6F', borderColor: '#2C4A6F' }, // ปุ่มช่วงเวลาตอนถูกเลือก
  timeSlotChipDisabled: { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0' }, // ปุ่มช่วงเวลาตอนคิวเต็ม
  timeSlotText: { fontSize: 12, color: '#2C4A6F', fontWeight: '600' }, // ตัวอักษรเวลาปกติ
  timeSlotTextSelected: { color: '#FFF' }, // ตัวอักษรเวลาตอนถูกเลือก
  timeSlotTextDisabled: { color: '#94A3B8' }, // ตัวอักษรเวลาตอนคิวเต็ม

  textAreaWrapper: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, paddingHorizontal: 12, backgroundColor: '#FFF' }, // กรอบช่องกรอกหมายเหตุ
  textArea: { height: 90, textAlignVertical: 'top', paddingTop: 10, fontSize: 14, color: '#1E293B' }, // ช่องกรอกหมายเหตุหลายบรรทัด

  noticeCard: { backgroundColor: '#F0F9FF', borderWidth: 1, borderColor: '#BAE6FD', borderRadius: 12, padding: 12, marginTop: 16 }, // การ์ดคำแนะนำ
  noticeHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 }, // แถวหัวข้อคำแนะนำ
  noticeTitle: { fontSize: 13, fontWeight: 'bold', color: '#0369A1' }, // หัวข้อคำแนะนำ
  noticeText: { fontSize: 12, color: '#0C4A6E', lineHeight: 18 }, // เนื้อหาคำแนะนำ
  boldText: { fontWeight: 'bold' }, // ตัวอักษรเน้นตัวหนา

  footerText: { fontSize: 12, color: '#64748B', marginTop: 14, textAlign: 'center' }, // ข้อความหมายเหตุด้านล่าง

  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.4)', justifyContent: 'center', alignItems: 'center', padding: 20 }, // พื้นหลังมืดของ Modal
  modalContainer: { backgroundColor: '#FFF', borderRadius: 16, width: '100%', maxHeight: '70%', paddingVertical: 14, paddingHorizontal: 12 }, // กล่องเนื้อหา Modal
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 10, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }, // ส่วนหัว Modal
  modalTitleText: { fontSize: 15, fontWeight: 'bold', color: '#1E3A5F' }, // หัวข้อ Modal
  modalSubTitleText: { fontSize: 12, color: '#64748B', marginTop: 2 }, // หัวข้อย่อยแสดงวันเวลาใน Modal
  modalItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: '#F8FAFC' }, // รายการตัวเลือกใน Modal
  modalItemSelected: { backgroundColor: '#EBF3FA', borderRadius: 8 }, // สีพื้นหลังรายการที่ถูกเลือก
  modalItemDisabled: { backgroundColor: '#F8FAFC', opacity: 0.7 }, // สีพื้นหลังรายการที่คิวเต็มแล้ว
  petItemRow: { flexDirection: 'row', alignItems: 'center' }, // แถวรูปและชื่อใน Modal
  modalPetAvatar: { width: 32, height: 32, borderRadius: 16, marginRight: 10 }, // รูปโปรไฟล์ใน Modal
  modalPetPlaceholder: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#EBF3FA', justifyContent: 'center', alignItems: 'center', marginRight: 10 }, // ไอคอนแทนรูปโปรไฟล์
  modalItemText: { fontSize: 13, color: '#333' }, // ตัวอักษรรายการใน Modal
  modalItemTextSelected: { color: '#2C4A6F', fontWeight: 'bold' }, // ตัวอักษรรายการที่ถูกเลือก
  modalItemTextDisabled: { color: '#94A3B8' }, // ตัวอักษรรายการที่คิวเต็ม

  vetStatusRight: { flexDirection: 'row', alignItems: 'center' }, // กล่องป้ายสถานะสัตวแพทย์ด้านขวา
  vetStatusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 }, // กรอบป้ายสถานะสัตวแพทย์
  vetBadgeAvailable: { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0' }, // สีป้ายว่าง
  vetBadgeFull: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' }, // สีป้ายเต็มแล้ว
  vetStatusText: { fontSize: 11, fontWeight: 'bold' }, // ตัวอักษรในป้ายสถานะ
  vetTextAvailable: { color: '#059669' }, // ตัวอักษรสีเขียว (ว่าง)
  vetTextFull: { color: '#DC2626' }, // ตัวอักษรสีแดง (เต็มแล้ว)

  bottomBar: { paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#FFF', borderTopWidth: 1, borderTopColor: '#E2EBF2' }, // แถบปุ่มด้านล่างสุด
  confirmButton: { backgroundColor: '#2C4A6F', height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' }, // ปุ่มยืนยันการนัดหมาย
  confirmButtonText: { color: '#FFF', fontSize: 15, fontWeight: 'bold' } // ตัวอักษรปุ่มยืนยัน
});