import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator, Alert, Switch } from 'react-native';
import { Feather } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { API_URL, GUEST_WEB_URL } from '../../config';

// Component แสดง QR Code ประจำตัวสัตว์เลี้ยงและการตั้งค่าข้อมูลสาธารณะ
export default function PetQrTab({ pet, onResetQr, isResettingQr }) {
  // Ref และ State เก็บข้อมูลในหน้าจอ
  const qrSvgRef = useRef(); // อ้างอิงคอมโพเนนต์ SVG ของ QR Code เพื่อแปลงเป็นรูปภาพ
  const [loadingSettings, setLoadingSettings] = useState(true); // สถานะกำลังโหลดการตั้งค่าการแสดงผล
  const [savingSettings, setSavingSettings] = useState(false); // สถานะกำลังบันทึกการตั้งค่า
  const [copied, setCopied] = useState(false); // สถานะแสดงผลการคัดลอกรหัสสำเร็จ

  // State เก็บสถานะเปิด/ปิดการแสดงข้อมูลแต่ละฟิลด์เมื่อมีผู้สแกน QR Code
  const [settings, setSettings] = useState({
    Pet_name: false, // ชื่อสัตว์เลี้ยง
    Animal_type: false, // ชนิดสัตว์
    species: false, // สายพันธุ์
    weight: false, // น้ำหนัก
    birthdate: false, // วันเกิด/อายุ
    detail: false, // ข้อควรระวัง/แพ้ยา
    Pet_owner_name: false, // ชื่อ-นามสกุลเจ้าของ
    email: false, // อีเมลเจ้าของ
    phone: false, // เบอร์โทรศัพท์เจ้าของ
  });

  // โหลดการตั้งค่าการแสดงผลเมื่อรหัสสัตว์เลี้ยงพร้อมใช้งาน
  useEffect(() => {
    if (pet?.pet_id) {
      fetchShowQrSettings(); // เรียกฟังก์ชันโหลดการตั้งค่าจากเซิร์ฟเวอร์
    }
  }, [pet?.pet_id]);

  // รีเซ็ตสถานะปุ่มคัดลอกเมื่อมีการสร้างรหัส QR Code ใหม่
  useEffect(() => {
    setCopied(false);
  }, [pet?.qr_code]);

  // ฟังก์ชันดึงข้อมูลการตั้งค่าการแสดงผลสาธารณะของสัตว์เลี้ยง
  const fetchShowQrSettings = async () => {
    try {
      const response = await fetch(`${API_URL}/pets/showqr/${pet.pet_id}`); // ยิง API ขอข้อมูลตั้งค่า QR
      if (response.ok) {
        const data = await response.json();
        setSettings({ // อัปเดตสถานะสวิตช์แต่ละรายการลง State
          Pet_name: Boolean(data.Pet_name),
          Animal_type: Boolean(data.Animal_type),
          species: Boolean(data.species),
          weight: Boolean(data.weight),
          birthdate: Boolean(data.birthdate),
          detail: Boolean(data.detail),
          Pet_owner_name: Boolean(data.Pet_owner_name),
          email: Boolean(data.email),
          phone: Boolean(data.phone),
        });
      }
    } catch (error) {
      console.log('Fetch ShowQr Error:', error); // แสดง Error ใน Console
    } finally {
      setLoadingSettings(false); // ปิดตัวหมุนโหลดการตั้งค่า
    }
  };

  // ฟังก์ชันสลับสถานะเปิด/ปิดของแต่ละสวิตช์
  const handleToggle = (field) => {
    setSettings((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  // ฟังก์ชันบันทึกการตั้งค่าการแสดงผลสาธารณะไปยังเซิร์ฟเวอร์
  const handleSaveSettings = async () => {
    setSavingSettings(true); // เปิดตัวหมุนกำลังบันทึก
    try {
      const response = await fetch(`${API_URL}/pets/showqr/${pet.pet_id}`, {
        method: 'PUT', // ยิง API อัปเดตการตั้งค่า QR
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });

      const result = await response.json();

      if (response.ok) { // ถ้าบันทึกสำเร็จ
        Alert.alert('สำเร็จ', 'บันทึกการตั้งค่าการแสดงผลสำเร็จ');
      } else {
        Alert.alert('เกิดข้อผิดพลาด', result.message || 'ไม่สามารถบันทึกการตั้งค่าได้');
      }
    } catch (error) {
      console.log('Save ShowQr Network Error:', error);
      Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
    } finally {
      setSavingSettings(false); // ปิดตัวหมุนกำลังบันทึก
    }
  };

  // ฟังก์ชันแปลงรูปภาพ QR Code เป็นไฟล์ PNG เพื่อบันทึกหรือแชร์ออกภายนอก
  const handleSaveOrShareQr = async () => {
    if (!qrSvgRef.current) { // เช็คว่ามีคอมโพเนนต์ QR Code พร้อมใช้งานไหม
      Alert.alert('แจ้งเตือน', 'ไม่พบรูปภาพ QR Code');
      return;
    }

    qrSvgRef.current.toDataURL(async (dataURL) => { // แปลง SVG เป็นข้อมูลภาพ Base64
      try {
        const filename = `pet_qr_${pet?.pet_id}.png`; // ตั้งชื่อไฟล์ภาพ
        const fileUri = `${FileSystem.cacheDirectory}${filename}`; // ตำแหน่งบันทึกไฟล์ชั่วคราวในเครื่อง

        await FileSystem.writeAsStringAsync(fileUri, dataURL, { // เขียนไฟล์ภาพลง Cache
          encoding: FileSystem.EncodingType.Base64,
        });

        if (await Sharing.isAvailableAsync()) { // เช็คว่าอุปกรณ์รองรับเมนูแชร์/บันทึกหรือไม่
          await Sharing.shareAsync(fileUri, {
            mimeType: 'image/png',
            dialogTitle: 'บันทึกหรือแชร์ QR Code สัตว์เลี้ยง',
            UTI: 'image/png',
          });
        } else {
          Alert.alert('แจ้งเตือน', 'อุปกรณ์นี้ไม่รองรับการแชร์หรือบันทึกรูปภาพ');
        }
      } catch (err) {
        console.log('Share QR Error:', err);
        Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถดำเนินการได้');
      }
    });
  };

  const qrCodeValue = pet?.qr_code || pet?.pet_id || '-'; // รหัสอ้างอิง QR Code ของสัตว์เลี้ยง
  const publicWebUrl = `${GUEST_WEB_URL}/guest/pet/${qrCodeValue}`; // ลิงก์หน้าเว็บสาธารณะที่จะเปิดเมื่อสแกน

  // ฟังก์ชันคัดลอกรหัส QR Code ลงคลิปบอร์ด
  const handleCopyQrCode = async () => {
    if (!qrCodeValue || qrCodeValue === '-') return;
    try {
      await Clipboard.setStringAsync(String(qrCodeValue)); // คัดลอกรหัสลงคลิปบอร์ด
      setCopied(true); // เปลี่ยนสถานะปุ่มเป็นคัดลอกแล้ว
      setTimeout(() => setCopied(false), 2000); // คืนค่าปุ่มกลับเป็นปกติหลังผ่านไป 2 วินาที
    } catch (error) {
      console.log('Copy QR Error:', error);
      Alert.alert('แจ้งเตือน', 'กรุณากดค้างที่รหัสเพื่อคัดลอก');
    }
  };

  // ส่วนของ UI
  return (
    <View style={styles.container}>
      {/* การ์ดแสดง QR Code */}
      <View style={styles.qrCardContainer}>
        <View style={styles.qrTopBar} />
        <View style={styles.qrInnerBox}>
          <QRCode
            value={publicWebUrl}
            size={180}
            color="#1E293B"
            backgroundColor="#FFF"
            getRef={(ref) => (qrSvgRef.current = ref)}
          />
        </View>

        {/* แสดงรหัส QR Code ใต้รูป พร้อมปุ่มคัดลอก */}
        <View style={[styles.qrCodeBox, copied && styles.qrCodeBoxCopied]}>
          <Text style={styles.qrCodeLabel}>รหัส: </Text>
          <Text style={styles.qrCodeText} selectable numberOfLines={1} ellipsizeMode="middle">
            {qrCodeValue}
          </Text>
          <TouchableOpacity
            style={[styles.copyBtn, copied && styles.copyBtnCopied]}
            onPress={handleCopyQrCode}
            activeOpacity={0.75}
          >
            <Feather
              name={copied ? 'check' : 'copy'}
              size={12}
              color={copied ? '#059669' : '#2563EB'}
              style={{ marginRight: 4 }}
            />
            <Text style={[styles.copyBtnText, copied && styles.copyBtnTextCopied]}>
              {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.qrPetName}>{pet?.pet_name}</Text>
        <Text style={styles.qrSubText}>สแกนเพื่อดูข้อมูลฉุกเฉินและข้อมูลติดต่อ</Text>
      </View>

      {/* ปุ่มแชร์ / บันทึก QR Code */}
      <TouchableOpacity style={styles.saveQrBtn} onPress={handleSaveOrShareQr} activeOpacity={0.85}>
        <Feather name="share-2" size={18} color="#FFF" style={{ marginRight: 8 }} />
        <Text style={styles.saveQrBtnText}>บันทึกหรือแชร์ QR Code</Text>
      </TouchableOpacity>

      {/* การ์ดรีเซ็ต QR Code */}
      <View style={styles.resetCard}>
        <View style={styles.resetTitleRow}>
          <Feather name="refresh-cw" size={16} color="#D97706" style={{ marginRight: 6 }} />
          <Text style={styles.resetTitle}>รีเซ็ตคิวอาร์โค้ด</Text>
        </View>
        <Text style={styles.resetSub}>หากสร้าง QR Code ใหม่ โค้ดเดิมจะไม่สามารถนำมาสแกนดูข้อมูลได้อีกต่อไป</Text>
        <TouchableOpacity
          style={styles.resetActionBtn}
          onPress={onResetQr}
          disabled={isResettingQr}
          activeOpacity={0.8}
        >
          {isResettingQr ? (
            <ActivityIndicator size="small" color="#D97706" />
          ) : (
            <>
              <Feather name="refresh-cw" size={14} color="#D97706" style={{ marginRight: 6 }} />
              <Text style={styles.resetActionBtnText}>สร้าง QR Code ใหม่</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* ตั้งค่าข้อมูลที่ต้องการให้แสดงผลสาธารณะ */}
      <View style={styles.sectionHeaderRow}>
        <Feather name="sliders" size={16} color="#20435C" style={{ marginRight: 6 }} />
        <Text style={styles.sectionHeaderTitle}>ตั้งค่าข้อมูลที่แสดงสาธารณะ</Text>
      </View>

      {/* การ์ดสวิตช์เปิด-ปิดข้อมูลที่จะแสดงบนหน้าเว็บสาธารณะ */}
      <View style={styles.configCard}>
        {loadingSettings ? (
          <ActivityIndicator size="small" color="#2563EB" style={{ marginVertical: 24 }} />
        ) : (
          <>
            {/* กลุ่มตั้งค่าข้อมูลสัตว์เลี้ยง */}
            <View style={styles.groupHeader}>
              <Feather name="heart" size={14} color="#2563EB" style={{ marginRight: 6 }} />
              <Text style={styles.groupTitle}>ข้อมูลสัตว์เลี้ยง</Text>
            </View>

            <SwitchItem label="ชื่อสัตว์เลี้ยง" value={settings.Pet_name} onToggle={() => handleToggle('Pet_name')} />
            <SwitchItem label="ชนิดสัตว์" value={settings.Animal_type} onToggle={() => handleToggle('Animal_type')} />
            <SwitchItem label="สายพันธุ์" value={settings.species} onToggle={() => handleToggle('species')} />
            <SwitchItem label="น้ำหนัก" value={settings.weight} onToggle={() => handleToggle('weight')} />
            <SwitchItem label="อายุ / วันเกิด" value={settings.birthdate} onToggle={() => handleToggle('birthdate')} />
            <SwitchItem label="ข้อควรระวัง / แพ้ยา" value={settings.detail} onToggle={() => handleToggle('detail')} />

            {/* กลุ่มตั้งค่าข้อมูลติดต่อเจ้าของ */}
            <View style={[styles.groupHeader, { marginTop: 18 }]}>
              <Feather name="user" size={14} color="#2563EB" style={{ marginRight: 6 }} />
              <Text style={styles.groupTitle}>ข้อมูลเจ้าของ</Text>
            </View>

            <SwitchItem label="ชื่อ-นามสกุล" value={settings.Pet_owner_name} onToggle={() => handleToggle('Pet_owner_name')} />
            <SwitchItem label="อีเมล" value={settings.email} onToggle={() => handleToggle('email')} />
            <SwitchItem label="เบอร์โทรศัพท์" value={settings.phone} onToggle={() => handleToggle('phone')} isLast />

            {/* ปุ่มบันทึกการตั้งค่า */}
            <TouchableOpacity
              style={styles.submitConfigBtn}
              onPress={handleSaveSettings}
              disabled={savingSettings}
              activeOpacity={0.85}
            >
              {savingSettings ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={styles.submitConfigBtnText}>บันทึกการตั้งค่า</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* แถบแจ้งเตือนความปลอดภัย */}
      <View style={styles.warningBanner}>
        <Feather name="alert-circle" size={14} color="#DC2626" style={{ marginRight: 6 }} />
        <Text style={styles.footerWarning}>
          โปรดระมัดระวังการเปิดเผยข้อมูลติดต่อส่วนบุคคลสู่สาธารณะ
        </Text>
      </View>
    </View>
  );
}

// Component ย่อยสำหรับแสดงแถวสวิตช์เปิด-ปิดแต่ละรายการ
function SwitchItem({ label, value, onToggle, isLast }) {
  return (
    <View style={[styles.switchRow, isLast && styles.switchRowLast]}>
      <Text style={styles.switchLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onToggle}
        trackColor={{ false: '#CBD5E1', true: '#93C5FD' }}
        thumbColor={value ? '#2563EB' : '#FFFFFF'}
      />
    </View>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  container: { paddingBottom: 30 }, // ระยะห่างด้านล่างสุด
  qrCardContainer: {
    backgroundColor: '#FFF', // พื้นหลังการ์ดสีขาว
    borderRadius: 16, // มุมโค้ง
    alignItems: 'center', // จัดเนื้อหากึ่งกลางแนวนอน
    paddingVertical: 24, // ระยะห่างบนล่าง
    paddingHorizontal: 20, // ระยะห่างซ้ายขวา
    marginBottom: 14, // ระยะห่างด้านล่าง
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#E2E8F0', // สีขอบ
    overflow: 'hidden', // ตัดส่วนเกินแถบสีด้านบน
    shadowColor: '#000', // สีเงา
    shadowOpacity: 0.03, // ความจางเงา
    shadowRadius: 4, // รัศมีเงา
    elevation: 1, // เงาบน Android
  },
  qrTopBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 4, backgroundColor: '#2563EB' }, // แถบสีน้ำเงินคาดบนสุดของการ์ด
  qrInnerBox: {
    padding: 14, // ระยะห่างรอบรูป QR Code
    backgroundColor: '#FFFFFF', // พื้นหลังสีขาว
    borderRadius: 12, // มุมโค้ง
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#F1F5F9', // สีขอบอ่อน
    marginBottom: 12, // ระยะห่างด้านล่าง
  },
  qrCodeBox: {
    flexDirection: 'row', // จัดรหัสและปุ่มคัดลอกแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    backgroundColor: '#F1F5F9', // พื้นหลังสีเทาอ่อน
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#E2E8F0', // สีขอบ
    paddingLeft: 12, // ระยะห่างด้านซ้าย
    paddingRight: 6, // ระยะห่างด้านขวา
    paddingVertical: 5, // ระยะห่างบนล่าง
    borderRadius: 10, // มุมโค้ง
    marginBottom: 12, // ระยะห่างด้านล่าง
    maxWidth: '100%', // จำกัดความกว้างไม่ให้ล้นการ์ด
  },
  qrCodeBoxCopied: {
    backgroundColor: '#ECFDF5', // เปลี่ยนพื้นหลังเป็นสีเขียวอ่อนเมื่อคัดลอกแล้ว
    borderColor: '#A7F3D0', // เปลี่ยนสีขอบเป็นสีเขียว
  },
  qrCodeLabel: {
    fontSize: 12, // ขนาดตัวอักษรคำว่ารหัส
    color: '#64748B', // สีเทา
    fontWeight: '600',
  },
  qrCodeText: {
    fontSize: 12, // ขนาดตัวอักษรรหัส QR
    color: '#1E293B', // สีเข้ม
    fontWeight: 'bold',
    flexShrink: 1, // ย่อข้อความถ้ายาวเกินพื้นที่
    marginRight: 8, // ระยะห่างจากปุ่มคัดลอก
  },
  copyBtn: {
    flexDirection: 'row', // จัดไอคอนกับข้อความแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    backgroundColor: '#FFFFFF', // พื้นหลังสีขาว
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#DBEAFE', // สีขอบฟ้าอ่อน
    paddingHorizontal: 8, // ระยะห่างซ้ายขวา
    paddingVertical: 4, // ระยะห่างบนล่าง
    borderRadius: 7, // มุมโค้ง
  },
  copyBtnCopied: {
    backgroundColor: '#D1FAE5', // พื้นหลังสีเขียวเมื่อคัดลอกสำเร็จ
    borderColor: '#6EE7B7',
  },
  copyBtnText: {
    fontSize: 11, // ขนาดตัวอักษรปุ่มคัดลอก
    fontWeight: 'bold',
    color: '#2563EB', // สีน้ำเงิน
  },
  copyBtnTextCopied: {
    color: '#059669', // สีเขียวเมื่อคัดลอกสำเร็จ
  },
  qrPetName: { fontSize: 18, fontWeight: 'bold', color: '#1E293B' }, // ชื่อสัตว์เลี้ยงใต้ QR Code
  qrSubText: { fontSize: 12, color: '#64748B', marginTop: 4 }, // คำอธิบายการสแกน

  saveQrBtn: {
    backgroundColor: '#2563EB', // พื้นหลังปุ่มสีน้ำเงิน
    borderRadius: 12, // มุมโค้ง
    height: 48, // ความสูงปุ่ม
    flexDirection: 'row', // จัดไอคอนกับข้อความแนวนอน
    justifyContent: 'center', // จัดกึ่งกลางแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    marginBottom: 14, // ระยะห่างด้านล่าง
    shadowColor: '#2563EB', // สีเงา
    shadowOpacity: 0.15, // ความจางเงา
    shadowRadius: 4, // รัศมีเงา
    elevation: 2, // เงาบน Android
  },
  saveQrBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 15 }, // ตัวอักษรปุ่มบันทึก/แชร์

  resetCard: {
    backgroundColor: '#FFFBEB', // พื้นหลังการ์ดรีเซ็ตสีเหลืองอ่อน
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#FDE68A', // สีขอบเหลือง
    borderRadius: 14, // มุมโค้ง
    padding: 14, // ระยะห่างภายใน
    marginBottom: 18, // ระยะห่างด้านล่าง
  },
  resetTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 }, // แถวหัวข้อรีเซ็ต
  resetTitle: { fontSize: 14, fontWeight: 'bold', color: '#B45309' }, // หัวข้อรีเซ็ตสีส้มเข้ม
  resetSub: { fontSize: 12, color: '#92400E', marginBottom: 10, lineHeight: 18 }, // คำเตือนผลของการรีเซ็ต
  resetActionBtn: {
    flexDirection: 'row', // จัดไอคอนกับข้อความแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    justifyContent: 'center', // จัดกึ่งกลางแนวนอน
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#FCD34D', // สีขอบเหลือง
    borderRadius: 8, // มุมโค้ง
    height: 38, // ความสูงปุ่ม
    backgroundColor: '#FFF', // พื้นหลังสีขาว
  },
  resetActionBtnText: { color: '#B45309', fontWeight: 'bold', fontSize: 13 }, // ตัวอักษรปุ่มสร้าง QR ใหม่

  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 }, // หัวข้อส่วนตั้งค่าสาธารณะ
  sectionHeaderTitle: { fontSize: 15, fontWeight: 'bold', color: '#20435C' }, // ตัวอักษรหัวข้อส่วนตั้งค่า

  configCard: {
    backgroundColor: '#FFF', // พื้นหลังการ์ดสีขาว
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#E2E8F0', // สีขอบ
    borderRadius: 16, // มุมโค้ง
    padding: 16, // ระยะห่างภายใน
    marginBottom: 14, // ระยะห่างด้านล่าง
    shadowColor: '#000', // สีเงา
    shadowOpacity: 0.03, // ความจางเงา
    shadowRadius: 4, // รัศมีเงา
    elevation: 1, // เงาบน Android
  },
  groupHeader: {
    flexDirection: 'row', // จัดไอคอนกับหัวข้อกลุ่มแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    marginBottom: 8, // ระยะห่างด้านล่าง
    paddingBottom: 6, // ระยะห่างเหนือเส้นคั่น
    borderBottomWidth: 1, // เส้นคั่นด้านล่าง
    borderBottomColor: '#F1F5F9', // สีเส้นคั่น
  },
  groupTitle: { fontSize: 14, fontWeight: 'bold', color: '#1E293B' }, // หัวข้อกลุ่มข้อมูล

  switchRow: {
    flexDirection: 'row', // จัดป้ายชื่อซ้ายคู่กับสวิตช์ขวา
    justifyContent: 'space-between', // กระจายซ้ายขวา
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    paddingVertical: 10, // ระยะห่างบนล่างแต่ละแถว
    borderBottomWidth: 1, // เส้นคั่นบางๆ
    borderBottomColor: '#F8FAFC', // สีเส้นคั่น
  },
  switchRowLast: { borderBottomWidth: 0 }, // ซ่อนเส้นคั่นแถวสุดท้าย
  switchLabel: { fontSize: 14, color: '#334155', fontWeight: '500' }, // ชื่อรายการตั้งค่า

  submitConfigBtn: {
    backgroundColor: '#2563EB', // พื้นหลังปุ่มบันทึกสีน้ำเงิน
    borderRadius: 10, // มุมโค้ง
    height: 46, // ความสูงปุ่ม
    justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
    alignItems: 'center', // จัดกึ่งกลางแนวนอน
    marginTop: 18, // ระยะห่างด้านบน
  },
  submitConfigBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 14 }, // ตัวอักษรปุ่มบันทึกการตั้งค่า

  warningBanner: {
    flexDirection: 'row', // จัดไอคอนกับข้อความเตือนแนวนอน
    alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
    justifyContent: 'center', // จัดกึ่งกลางแนวนอน
    backgroundColor: '#FEF2F2', // พื้นหลังสีแดงอ่อน
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#FCA5A5', // สีขอบแดงอ่อน
    borderRadius: 10, // มุมโค้ง
    padding: 10, // ระยะห่างภายใน
  },
  footerWarning: { fontSize: 11, color: '#991B1B', fontWeight: '500' }, // ข้อความเตือนความปลอดภัยด้านล่างสุด
});