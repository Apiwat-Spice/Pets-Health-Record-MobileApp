import { StatusBar } from "expo-status-bar";
import {
  StyleSheet,
  Text,
  View,
  Alert,
  Linking,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useEffect } from "react";
import { Ionicons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions, scanFromURLAsync } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { GUEST_WEB_URL } from "../../config";

const SCAN_SIZE = 240; // ขนาดความกว้างและความสูงของกรอบสแกน QR Code (พิกเซล)
const MASK_COLOR = "rgba(0, 0, 0, 0.62)"; // สีพื้นหลังทึบโปร่งแสงรอบกรอบสแกน

// Component หลักของหน้าจอสแกน QR Code (รองรับทั้งกล้องและการเลือกรูปจากคลังภาพ)
export default function ScanQR() {
  const insets = useSafeAreaInsets(); // ระยะขอบปลอดภัยของหน้าจอ (เช่น รอยบากด้านบน)
  const { width, height } = useWindowDimensions(); // ขนาดความกว้างและความสูงของหน้าจอปัจจุบัน
  const [permission, requestPermission] = useCameraPermissions(); // สถานะและฟังก์ชันขอสิทธิ์ใช้งานกล้อง
  const [scanned, setScanned] = useState(false); // สถานะป้องกันการสแกนซ้ำติดกัน
  const [isScanningImage, setIsScanningImage] = useState(false); // สถานะกำลังประมวลผลสแกนจากรูปภาพ
  const [torchOn, setTorchOn] = useState(false); // สถานะเปิด/ปิดไฟแฟลช

  // คำนวณตำแหน่งกึ่งกลางหน้าจอแบบค่าพิกเซลแน่นอน ป้องกันกรอบเลื่อนไปชิดขอบบน
  const topMaskHeight = Math.max(130, Math.round((height - SCAN_SIZE) / 2) - 45);
  const sideMaskWidth = Math.max(20, (width - SCAN_SIZE) / 2);
  const bottomMaskHeight = Math.max(160, height - topMaskHeight - SCAN_SIZE);

  // ขอสิทธิ์ใช้งานกล้องอัตโนมัติเมื่อเข้าหน้าจอหากยังไม่ได้อนุญาต
  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) {
      requestPermission();
    }
  }, [permission]);

  // ฟังก์ชันจัดการข้อมูลที่อ่านได้จาก QR Code และเปิดลิงก์เว็บเพจ
  const processQrData = async (data) => {
    try {
      let targetUrl = String(data).trim();
      // หากข้อมูลไม่ใช่ URL เต็ม ให้ต่อท้ายเป็นลิงก์ดูข้อมูลสัตว์เลี้ยงสาธารณะ
      if (!targetUrl.startsWith("http://") && !targetUrl.startsWith("https://")) {
        targetUrl = `${GUEST_WEB_URL}/guest/pet/${targetUrl}`;
      }

      const supported = await Linking.canOpenURL(targetUrl); // ตรวจสอบว่าอุปกรณ์สามารถเปิดลิงก์นี้ได้หรือไม่
      if (supported) {
        await Linking.openURL(targetUrl); // เปิดเบราว์เซอร์ไปยังลิงก์ปลายทาง
      } else {
        Alert.alert("ไม่สามารถเปิดลิงก์ได้", `ข้อมูลใน QR Code: ${data}`);
      }
    } catch (error) {
      console.error("Open URL Error:", error);
      Alert.alert("เกิดข้อผิดพลาด", "ไม่สามารถเปิดเว็บเพจได้");
    }
  };

  // ฟังก์ชันทำงานเมื่อกล้องตรวจจับ QR Code ได้
  const handleBarcodeScanned = async ({ data }) => {
    if (scanned || isScanningImage) return; // ข้ามหากกำลังประมวลผลอยู่
    setScanned(true); // ล็อกการสแกนชั่วคราว

    try {
      await processQrData(data); // ประมวลผลข้อมูลที่สแกนได้
    } finally {
      setTimeout(() => setScanned(false), 3000); // ปลดล็อกให้สแกนใหม่ได้หลังผ่านไป 3 วินาที
    }
  };

  // ฟังก์ชันเลือกรูปภาพจากคลังภาพในเครื่องเพื่อสแกนหา QR Code
  const handlePickImageAndScan = async () => {
    if (isScanningImage) return;

    try {
      const mediaPermission = await ImagePicker.requestMediaLibraryPermissionsAsync(); // ขอสิทธิ์เข้าถึงคลังรูปภาพ
      if (!mediaPermission.granted) {
        Alert.alert(
          "ต้องการสิทธิ์เข้าถึงรูปภาพ",
          "กรุณาอนุญาตให้แอปเข้าถึงคลังรูปภาพเพื่อสแกน QR Code จากรูปภาพ"
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"], // เลือกเฉพาะไฟล์รูปภาพ
        allowsEditing: false, // ไม่ต้องครอปรูปก่อนสแกน
        quality: 1, // ใช้ความละเอียดสูงสุดเพื่อให้อ่าน QR Code ได้แม่นยำ
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return; // หยุดทำงานหากผู้ใช้กดยกเลิกการเลือกรูป
      }

      setIsScanningImage(true); // เปิดตัวหมุนกำลังประมวลผลรูปภาพ
      const imageUri = result.assets[0].uri; // ที่อยู่ไฟล์รูปภาพที่เลือก
      const scannedResults = await scanFromURLAsync(imageUri, ["qr"]); // อ่านค่า QR Code จากรูปภาพ

      if (scannedResults && scannedResults.length > 0 && scannedResults[0].data) {
        setScanned(true);
        await processQrData(scannedResults[0].data); // เปิดลิงก์จากข้อมูลที่สแกนได้
        setTimeout(() => setScanned(false), 3000);
      } else {
        Alert.alert(
          "ไม่พบ QR Code",
          "ไม่พบ QR Code ในรูปภาพที่เลือก กรุณาลองเลือกรูปภาพที่คมชัดขึ้น"
        );
      }
    } catch (error) {
      console.error("Scan Image Error:", error);
      Alert.alert("เกิดข้อผิดพลาด", "ไม่สามารถสแกน QR Code จากรูปภาพนี้ได้");
    } finally {
      setIsScanningImage(false); // ปิดสถานะกำลังประมวลผลรูปภาพ
    }
  };

  // แสดงหน้าจอว่างระหว่างรอตรวจสอบสิทธิ์กล้องครั้งแรก
  if (!permission) {
    return <View style={styles.container} />;
  }

  // ส่วนของ UI
  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Camera Feed (ภาพจากกล้องหรือพื้นหลังสำรองกรณีไม่ได้รับสิทธิ์) */}
      {permission.granted ? (
        <CameraView
          style={StyleSheet.absoluteFillObject}
          enableTorch={torchOn}
          onBarcodeScanned={scanned || isScanningImage ? undefined : handleBarcodeScanned}
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        />
      ) : (
        <View style={styles.cameraFallback} />
      )}

      {/* Standard Centered Scanner Mask (ฉากบังแสงรอบกรอบเล็งตรงกลาง) */}
      <View style={[styles.maskWrapper, { width, height }]} pointerEvents="box-none">
        <View style={[styles.topMask, { width, height: topMaskHeight }]} pointerEvents="none" />

        <View style={[styles.middleRow, { width, height: SCAN_SIZE }]} pointerEvents="box-none">
          <View style={[styles.sideMask, { width: sideMaskWidth, height: SCAN_SIZE }]} pointerEvents="none" />

          {/* Center Reticle (กรอบสี่เหลี่ยมสำหรับวาง QR Code) */}
          <View style={styles.scanBox} pointerEvents="box-none">
            <View style={[styles.corner, styles.cornerTL]} pointerEvents="none" />
            <View style={[styles.corner, styles.cornerTR]} pointerEvents="none" />
            <View style={[styles.corner, styles.cornerBL]} pointerEvents="none" />
            <View style={[styles.corner, styles.cornerBR]} pointerEvents="none" />

            {/* แสดงปุ่มขออนุญาตใช้กล้องหากผู้ใช้ยังไม่ได้ให้สิทธิ์ */}
            {!permission.granted && (
              <View style={styles.permissionBox}>
                <Ionicons name="camera-outline" size={30} color="#CBD5E1" style={{ marginBottom: 8 }} />
                <Text style={styles.permissionText}>กรุณาอนุญาตการใช้กล้องเพื่อสแกน</Text>
                <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission}>
                  <Text style={styles.permissionBtnText}>เปิดใช้งานกล้อง</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          <View style={[styles.sideMask, { width: sideMaskWidth, height: SCAN_SIZE }]} pointerEvents="none" />
        </View>

        <View style={[styles.bottomMask, { width, height: bottomMaskHeight }]} pointerEvents="none">
          <Text style={styles.hintText}>วาง QR Code ให้อยู่ในกรอบเพื่อสแกน</Text>
        </View>
      </View>

      {/* Top Header & Flash Button (แถบหัวข้อด้านบนและปุ่มเปิด/ปิดไฟฉาย) */}
      <View style={[styles.topHeader, { top: insets.top + 12 }]} pointerEvents="box-none">
        <View style={styles.headerSpacer} />
        <Text style={styles.headerTitle}>สแกน QR Code</Text>
        <TouchableOpacity
          style={[styles.circleIconBtn, torchOn && styles.circleIconBtnActive]}
          activeOpacity={0.8}
          onPress={() => setTorchOn((prev) => !prev)}
          disabled={!permission.granted}
        >
          <Ionicons
            name={torchOn ? "flash" : "flash-off"}
            size={20}
            color={torchOn ? "#1E293B" : "#FFFFFF"}
          />
        </TouchableOpacity>
      </View>

      {/* Bottom-Right Gallery Icon Button (ปุ่มเลือกรูปภาพจากอัลบั้มมุมขวาล่าง) */}
      <View style={styles.bottomRightContainer} pointerEvents="box-none">
        <TouchableOpacity
          style={styles.galleryIconBtn}
          activeOpacity={0.85}
          onPress={handlePickImageAndScan}
          disabled={isScanningImage}
        >
          {isScanningImage ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons name="image-outline" size={26} color="#FFFFFF" />
          )}
        </TouchableOpacity>
        <Text style={styles.galleryLabel}>เลือกรูป</Text>
      </View>
    </View>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  container: {
    flex: 1, // ขยายเต็มหน้าจอ
    backgroundColor: "#000000", // พื้นหลังสีดำ
  },
  cameraFallback: {
    ...StyleSheet.absoluteFillObject, // ขยายเต็มพื้นที่หน้าจอ
    backgroundColor: "#0F172A", // พื้นหลังสีกรมท่าเข้มเมื่อปิดกล้อง
  },

  /* Centered Reticle Mask (ฉากบังแสงรอบกรอบสแกน) */
  maskWrapper: {
    position: "absolute", // วางซ้อนทับกล้อง
    top: 0,
    left: 0,
    zIndex: 1,
  },
  topMask: {
    backgroundColor: MASK_COLOR, // ฉากบังแสงด้านบน
  },
  middleRow: {
    flexDirection: "row", // จัดวางฉากซ้าย - กรอบสแกน - ฉากขวา แนวนอน
  },
  sideMask: {
    backgroundColor: MASK_COLOR, // ฉากบังแสงด้านข้าง
  },
  scanBox: {
    width: SCAN_SIZE, // ความกว้างกรอบสแกน
    height: SCAN_SIZE, // ความสูงกรอบสแกน
    backgroundColor: "transparent", // พื้นหลังโปร่งใสเห็นภาพกล้อง
    justifyContent: "center", // จัดเนื้อหากึ่งกลางแนวตั้ง
    alignItems: "center", // จัดเนื้อหากึ่งกลางแนวนอน
  },
  bottomMask: {
    backgroundColor: MASK_COLOR, // ฉากบังแสงด้านล่าง
    alignItems: "center", // จัดข้อความกึ่งกลางแนวนอน
    paddingTop: 22, // ระยะห่างจากขอบล่างของกรอบสแกน
  },

  /* Standard Corner Brackets (เส้นมุมกรอบสแกนทั้ง 4 ด้าน) */
  corner: {
    position: "absolute", // วางชิดมุมกรอบ
    width: 34, // ความยาวเส้นมุมแนวนอน
    height: 34, // ความยาวเส้นมุมแนวตั้ง
    borderColor: "#FFFFFF", // สีขาว
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 16,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 16,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 16,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 16,
  },

  /* Helper & Camera Permission (ข้อความแนะนำและกล่องขอสิทธิ์กล้อง) */
  hintText: {
    color: "rgba(255, 255, 255, 0.9)", // สีขาวโปร่งแสงเล็กน้อย
    fontSize: 14,
    fontWeight: "500",
  },
  permissionBox: {
    alignItems: "center", // จัดกึ่งกลางแนวนอน
    paddingHorizontal: 16, // ระยะห่างซ้ายขวา
  },
  permissionText: {
    color: "#E2E8F0", // สีเทาอ่อน
    fontSize: 12,
    textAlign: "center",
    marginBottom: 12,
  },
  permissionBtn: {
    backgroundColor: "#20435C", // สีพื้นหลังปุ่มเปิดกล้อง
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10, // มุมโค้ง
  },
  permissionBtnText: {
    color: "#FFFFFF", // ตัวอักษรสีขาว
    fontSize: 13,
    fontWeight: "bold",
  },

  /* Top Floating Header (แถบหัวข้อลอยด้านบน) */
  topHeader: {
    position: "absolute", // ลอยเหนือภาพกล้อง
    left: 20,
    right: 20,
    zIndex: 2,
    flexDirection: "row", // จัดเรียงแนวนอน
    alignItems: "center", // จัดกึ่งกลางแนวตั้ง
    justifyContent: "space-between", // กระจายซ้าย-กลาง-ขวา
  },
  headerSpacer: {
    width: 42, // ช่องว่างถ่วงสมดุลให้หัวข้ออยู่กึ่งกลางพอดี
  },
  headerTitle: {
    color: "#FFFFFF", // สีขาว
    fontSize: 17,
    fontWeight: "bold",
  },
  circleIconBtn: {
    width: 42, // ความกว้างปุ่มกลม
    height: 42, // ความสูงปุ่มกลม
    borderRadius: 21, // มุมโค้งวงกลม
    backgroundColor: "rgba(255, 255, 255, 0.18)", // พื้นหลังโปร่งแสง
    justifyContent: "center", // จัดไอคอนกึ่งกลางแนวตั้ง
    alignItems: "center", // จัดไอคอนกึ่งกลางแนวนอน
  },
  circleIconBtnActive: {
    backgroundColor: "#FDE047", // เปลี่ยนพื้นหลังเป็นสีเหลืองสว่างเมื่อเปิดแฟลช
  },

  /* Bottom-Right Gallery Button (ปุ่มเลือกรูปภาพมุมขวาล่าง) */
  bottomRightContainer: {
    position: "absolute", // วางลอยมุมขวาล่าง
    bottom: 24,
    right: 24,
    zIndex: 2,
    alignItems: "center", // จัดปุ่มกับป้ายชื่อกึ่งกลางแนวนอน
  },
  galleryIconBtn: {
    width: 56, // ความกว้างปุ่มกลม
    height: 56, // ความสูงปุ่มกลม
    borderRadius: 28, // มุมโค้งวงกลม
    backgroundColor: "rgba(255, 255, 255, 0.22)", // พื้นหลังโปร่งแสง
    borderWidth: 1, // ขอบบางสีขาวโปร่งแสง
    borderColor: "rgba(255, 255, 255, 0.35)",
    justifyContent: "center", // จัดไอคอนกึ่งกลางแนวตั้ง
    alignItems: "center", // จัดไอคอนกึ่งกลางแนวนอน
  },
  galleryLabel: {
    color: "#FFFFFF", // ตัวอักษรสีขาว
    fontSize: 12,
    fontWeight: "500",
    marginTop: 6, // ระยะห่างใต้ปุ่ม
  },
});