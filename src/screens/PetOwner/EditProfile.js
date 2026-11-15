import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView, Alert, Image, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import * as ImagePicker from 'expo-image-picker';
import { API_URL } from '../../config';

// Component หลักของหน้าแก้ไขโปรไฟล์เจ้าของสัตว์เลี้ยง
export default function EditProfile({ navigation }) {
    // State เก็บข้อมูลในหน้าจอ
    const [isLoading, setIsLoading] = useState(false); // สถานะกำลังบันทึกข้อมูล
    const [userEmail, setUserEmail] = useState(''); // เก็บอีเมลบัญชีผู้ใช้
    const [formData, setFormData] = useState({ // เก็บข้อมูลฟอร์มโปรไฟล์ทั้งหมด
        id: '', // รหัสเจ้าของสัตว์เลี้ยง
        username: '', // ชื่อผู้ใช้
        first_name: '', // ชื่อจริง
        last_name: '', // นามสกุล
        gender: '', // เพศ
        phone: '', // เบอร์โทรศัพท์
        address_line: '', // บ้านเลขที่/ถนน
        subdistrict: '', // ตำบล/แขวง
        district: '', // อำเภอ/เขต
        province: '', // จังหวัด
        postal_code: '', // รหัสไปรษณีย์
        profile_image_url: '', // ลิงก์รูปโปรไฟล์
        profile_image_public_id: '' // รหัสอ้างอิงรูปบน Cloudinary
    });
    const [imageBase64, setImageBase64] = useState(null); // เก็บข้อมูลรูปภาพแบบ Base64 กรณีมีการเปลี่ยนรูปใหม่

    // โหลดข้อมูลโปรไฟล์เดิมจากเครื่องเมื่อเปิดหน้านี้
    useEffect(() => {
        const loadData = async () => {
            const userStr = await SecureStore.getItemAsync("user"); // ดึงข้อมูลบัญชีผู้ใช้
            const profileStr = await SecureStore.getItemAsync("pet_owners"); // ดึงข้อมูลโปรไฟล์เจ้าของสัตว์เลี้ยง

            if (userStr) setUserEmail(JSON.parse(userStr).email); // ตั้งค่าอีเมล

            if (profileStr) { // นำข้อมูลโปรไฟล์เดิมมาใส่ในฟอร์ม
                const profile = JSON.parse(profileStr);
                setFormData({
                    id: profile.pet_owner_id,
                    username: profile.username || '',
                    first_name: profile.first_name || '',
                    last_name: profile.last_name || '',
                    gender: profile.gender || '',
                    phone: profile.phone || '',
                    address_line: profile.address_line || '',
                    subdistrict: profile.subdistrict || '',
                    district: profile.district || '',
                    province: profile.province || '',
                    postal_code: profile.postal_code || '',
                    profile_image_url: profile.profile_image_url || '',
                    profile_image_public_id: profile.profile_image_public_id || ''
                });
            }
        };
        loadData(); // เรียกใช้งานฟังก์ชันโหลดข้อมูล
    }, []);

    // ฟังก์ชันเลือกรูปโปรไฟล์ใหม่จากคลังภาพในเครื่อง
    const pickImage = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'], // เลือกเฉพาะไฟล์รูปภาพ
            allowsEditing: true, // เปิดให้ครอปตัดรูปได้
            aspect: [1, 1], // สัดส่วนสี่เหลี่ยมจัตุรัส
            quality: 0.8, // คุณภาพรูปภาพ 80%
            base64: true, // ขอข้อมูล Base64 สำหรับอัปโหลด
        });

        if (!result.canceled) { // ถ้าเลือกรูปสำเร็จ
            setFormData({ ...formData, profile_image_url: result.assets[0].uri }); // แสดงตัวอย่างรูปใหม่ทันที
            setImageBase64(result.assets[0].base64); // เก็บ Base64 ไว้เตรียมอัปโหลด
        }
    };

    // ฟังก์ชันอัปโหลดรูปภาพขึ้น Cloudinary
    const uploadToCloudinary = async (base64) => {
        try {
            const dataUrl = `data:image/jpeg;base64,${base64}`; // แปลงเป็น Data URL
            const response = await fetch('https://api.cloudinary.com/v1_1/dedkhhsja/image/upload/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    file: dataUrl,
                    upload_preset: 'pet_app_preset',
                    folder: 'Profile'
                }),
            });
            const result = await response.json();
            return result.secure_url ? { url: result.secure_url, publicId: result.public_id } : null; // คืนค่า URL และ Public ID
        } catch (error) {
            return null;
        }
    };

    // ฟังก์ชันตรวจสอบและบันทึกข้อมูลโปรไฟล์ที่แก้ไข
    const handleSave = async () => {
        if (!formData.first_name || !formData.last_name) { // เช็คว่ากรอกชื่อและนามสกุลครบไหม
            return Alert.alert('แจ้งเตือน', 'กรุณากรอกชื่อและนามสกุล');
        }

        setIsLoading(true); // เปิดตัวหมุนกำลังบันทึก
        try {
            let finalUrl = formData.profile_image_url; // ใช้ URL รูปเดิมเป็นค่าเริ่มต้น
            let finalPublicId = formData.profile_image_public_id;

            if (imageBase64) { // ถ้ามีการเลือกรูปใหม่ ให้อัปโหลดขึ้น Cloudinary ก่อน
                const cloudRes = await uploadToCloudinary(imageBase64);
                if (cloudRes) {
                    finalUrl = cloudRes.url; // อัปเดตเป็น URL รูปใหม่
                    finalPublicId = cloudRes.publicId;
                }
            }

            const payload = { // เตรียมข้อมูลสำหรับส่งอัปเดตไปยังเซิร์ฟเวอร์
                username: formData.username,
                first_name: formData.first_name,
                last_name: formData.last_name,
                gender: formData.gender,
                phone: formData.phone,
                address_line: formData.address_line,
                subdistrict: formData.subdistrict,
                district: formData.district,
                province: formData.province,
                postal_code: formData.postal_code,
                profile_image_url: finalUrl,
                profile_image_public_id: finalPublicId
            };

            const response = await fetch(`${API_URL}/profile/petowner/${formData.id}`, {
                method: 'PUT', // ยิง API อัปเดตโปรไฟล์
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            const result = await response.json();

            if (response.ok) { // ถ้าบันทึกสำเร็จ
                await SecureStore.setItemAsync("pet_owners", JSON.stringify(result.profile)); // อัปเดตข้อมูลใหม่ลงเครื่อง
                Alert.alert('สำเร็จ', 'อัปเดตโปรไฟล์เรียบร้อยแล้ว', [{ text: 'ตกลง', onPress: () => navigation.goBack() }]);
            } else {
                Alert.alert('เกิดข้อผิดพลาด', result.message || 'ไม่สามารถอัปเดตข้อมูลได้');
            }
        } catch (error) {
            Alert.alert('เกิดข้อผิดพลาด', 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้');
        } finally {
            setIsLoading(false); // ปิดตัวหมุนกำลังบันทึก
        }
    };

    // ส่วนของ UI
    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            {/* แถบ Header ด้านบน */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.7}>
                    <Feather name="arrow-left" size={24} color="#FFF" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>แก้ไขโปรไฟล์</Text>
                <View style={{ width: 24 }} />
            </View>

            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                    <View style={styles.card}>
                        {/* Avatar */}
                        <View style={styles.avatarWrapper}>
                            <TouchableOpacity style={styles.avatarContainer} onPress={pickImage} activeOpacity={0.85}>
                                {formData.profile_image_url ? (
                                    <Image source={{ uri: formData.profile_image_url }} style={styles.avatarImage} />
                                ) : (
                                    <Feather name="user" size={44} color="#96B9D7" />
                                )}
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.editIconBadge} onPress={pickImage} activeOpacity={0.85}>
                                <Feather name="camera" size={13} color="#FFF" />
                            </TouchableOpacity>
                        </View>

                        {/* แสดงชื่อ-นามสกุล และอีเมล */}
                        <Text style={styles.nameHeader}>
                            {formData.first_name || formData.last_name ? `${formData.first_name} ${formData.last_name}` : 'ระบุชื่อ-นามสกุล'}
                        </Text>
                        <Text style={styles.emailHeader}>{userEmail || 'ไม่มีข้อมูลอีเมล'}</Text>

                        {/* 1. ส่วนข้อมูลส่วนตัว */}
                        <View style={styles.formSection}>
                            <Text style={styles.sectionTitle}>ข้อมูลส่วนตัว</Text>

                            <Text style={styles.label}>ชื่อผู้ใช้ (Username)</Text>
                            <TextInput
                                style={styles.input}
                                value={formData.username}
                                onChangeText={(text) => setFormData({ ...formData, username: text })}
                                placeholder="ตั้งชื่อผู้ใช้ของคุณ"
                                placeholderTextColor="#94A3B8"
                            />

                            <Text style={styles.label}>ชื่อจริง (First Name) *</Text>
                            <TextInput
                                style={styles.input}
                                value={formData.first_name}
                                onChangeText={(text) => setFormData({ ...formData, first_name: text })}
                                placeholder="ชื่อจริง"
                                placeholderTextColor="#94A3B8"
                            />

                            <Text style={styles.label}>นามสกุล (Last Name) *</Text>
                            <TextInput
                                style={styles.input}
                                value={formData.last_name}
                                onChangeText={(text) => setFormData({ ...formData, last_name: text })}
                                placeholder="นามสกุล"
                                placeholderTextColor="#94A3B8"
                            />

                            <Text style={styles.label}>เบอร์โทรศัพท์</Text>
                            <TextInput
                                style={styles.input}
                                value={formData.phone}
                                onChangeText={(text) => setFormData({ ...formData, phone: text })}
                                placeholder="08X-XXX-XXXX"
                                keyboardType="phone-pad"
                                placeholderTextColor="#94A3B8"
                            />

                            {/* ตัวเลือกเพศ */}
                            <Text style={styles.label}>เพศ</Text>
                            <View style={styles.genderRow}>
                                {[
                                    { key: 'male', label: 'ชาย' },
                                    { key: 'female', label: 'หญิง' },
                                    { key: 'other', label: 'อื่นๆ' },
                                    { key: 'prefer_not_to_say', label: 'ไม่ระบุ' }
                                ].map((item) => {
                                    const isActive = formData.gender === item.key; // เช็คว่าตัวเลือกเพศนี้ถูกเลือกอยู่ไหม
                                    return (
                                        <TouchableOpacity
                                            key={item.key}
                                            style={[styles.genderBtn, isActive && styles.genderBtnActive]}
                                            onPress={() => setFormData({ ...formData, gender: item.key })}
                                            activeOpacity={0.8}
                                        >
                                            <Text style={[styles.genderText, isActive && styles.genderTextActive]}>
                                                {item.label}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>

                        {/* 2. ส่วนข้อมูลที่อยู่ */}
                        <View style={styles.formSection}>
                            <Text style={styles.sectionTitle}>ข้อมูลที่อยู่</Text>

                            <Text style={styles.label}>บ้านเลขที่ / ถนน / อาคาร</Text>
                            <TextInput
                                style={[styles.input, { height: 70, textAlignVertical: 'top', paddingTop: 10 }]}
                                value={formData.address_line}
                                onChangeText={(text) => setFormData({ ...formData, address_line: text })}
                                placeholder="เช่น 123/45 ซอย 5 ถนนแจ้งวัฒนะ"
                                multiline
                                placeholderTextColor="#94A3B8"
                            />

                            {/* แถวตำบล และ อำเภอ */}
                            <View style={styles.rowTwoCol}>
                                <View style={{ flex: 1, marginRight: 6 }}>
                                    <Text style={styles.label}>ตำบล / แขวง</Text>
                                    <TextInput
                                        style={styles.input}
                                        value={formData.subdistrict}
                                        onChangeText={(text) => setFormData({ ...formData, subdistrict: text })}
                                        placeholder="ตำบล/แขวง"
                                        placeholderTextColor="#94A3B8"
                                    />
                                </View>

                                <View style={{ flex: 1, marginLeft: 6 }}>
                                    <Text style={styles.label}>อำเภอ / เขต</Text>
                                    <TextInput
                                        style={styles.input}
                                        value={formData.district}
                                        onChangeText={(text) => setFormData({ ...formData, district: text })}
                                        placeholder="อำเภอ/เขต"
                                        placeholderTextColor="#94A3B8"
                                    />
                                </View>
                            </View>

                            {/* แถวจังหวัด และ รหัสไปรษณีย์ */}
                            <View style={styles.rowTwoCol}>
                                <View style={{ flex: 1, marginRight: 6 }}>
                                    <Text style={styles.label}>จังหวัด</Text>
                                    <TextInput
                                        style={styles.input}
                                        value={formData.province}
                                        onChangeText={(text) => setFormData({ ...formData, province: text })}
                                        placeholder="จังหวัด"
                                        placeholderTextColor="#94A3B8"
                                    />
                                </View>

                                <View style={{ flex: 1, marginLeft: 6 }}>
                                    <Text style={styles.label}>รหัสไปรษณีย์</Text>
                                    <TextInput
                                        style={styles.input}
                                        value={formData.postal_code}
                                        onChangeText={(text) => setFormData({ ...formData, postal_code: text })}
                                        placeholder="10XXX"
                                        keyboardType="number-pad"
                                        placeholderTextColor="#94A3B8"
                                    />
                                </View>
                            </View>
                        </View>

                        {/* ปุ่มบันทึก / ยกเลิก */}
                        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={isLoading} activeOpacity={0.85}>
                            {isLoading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveBtnText}>บันทึกข้อมูล</Text>}
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.cancelBtn} onPress={() => navigation.goBack()} disabled={isLoading} activeOpacity={0.85}>
                            <Text style={styles.cancelBtnText}>ยกเลิก</Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#F4F8FB' }, // พื้นหลังหลัก
    header: {
        backgroundColor: '#20435C', // สีแถบส่วนหัว
        paddingHorizontal: 16, // ระยะห่างซ้ายขวา
        paddingVertical: 14, // ระยะห่างบนล่าง
        flexDirection: 'row', // จัดเรียงแนวนอน
        alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
        justifyContent: 'space-between', // กระจายซ้าย-กลาง-ขวา
    },
    headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFF' }, // ตัวอักษรหัวข้อ
    backBtn: { padding: 4 }, // พื้นที่กดปุ่มย้อนกลับ
    scrollContent: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 }, // ขอบรอบเนื้อหา ScrollView

    card: {
        backgroundColor: '#FFF', // พื้นหลังการ์ดสีขาว
        borderRadius: 16, // มุมโค้ง
        padding: 20, // ระยะห่างภายใน
        alignItems: 'center', // จัดเนื้อหากึ่งกลางแนวนอน
        borderWidth: 1, // ความหนาขอบ
        borderColor: '#E2EBF2', // สีขอบ
    },
    avatarWrapper: { position: 'relative', marginBottom: 12 }, // กล่องอ้างอิงปุ่มกล้องบนรูปโปรไฟล์
    avatarContainer: {
        width: 90, // ความกว้างกรอบรูป
        height: 90, // ความสูงกรอบรูป
        borderRadius: 45, // มุมโค้งวงกลม
        borderWidth: 3, // ความหนาขอบ
        borderColor: '#96B9D7', // สีขอบฟ้า
        justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
        alignItems: 'center', // จัดกึ่งกลางแนวนอน
        backgroundColor: '#F0F5FA', // พื้นหลังตอนไม่มีรูป
        overflow: 'hidden', // ตัดส่วนเกินรูปภาพ
    },
    avatarImage: { width: '100%', height: '100%' }, // รูปโปรไฟล์เต็มกรอบ
    editIconBadge: {
        position: 'absolute', // วางซ้อนมุมขวาล่าง
        right: 0, // ชิดขวา
        bottom: 0, // ชิดล่าง
        backgroundColor: '#2C4A6F', // พื้นหลังสีน้ำเงินเข้ม
        width: 28, // ความกว้างปุ่ม
        height: 28, // ความสูงปุ่ม
        borderRadius: 14, // มุมโค้งวงกลม
        justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
        alignItems: 'center', // จัดกึ่งกลางแนวนอน
        borderWidth: 2, // ขอบสีขาว
        borderColor: '#FFF',
    },
    nameHeader: { fontSize: 18, fontWeight: 'bold', color: '#1E3A5F' }, // ชื่อ-นามสกุลใต้รูป
    emailHeader: { fontSize: 13, color: '#64748B', marginBottom: 16 }, // อีเมลใต้ชื่อ

    formSection: { width: '100%', marginBottom: 16 }, // หมวดหมู่ช่องกรอกข้อมูล
    sectionTitle: { fontSize: 14, fontWeight: 'bold', color: '#1E3A5F', marginBottom: 6, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', paddingBottom: 6 }, // หัวข้อหมวดหมู่
    label: { fontSize: 13, fontWeight: 'bold', color: '#1E3A5F', marginBottom: 6, marginTop: 10 }, // ป้ายชื่อช่องกรอก
    input: {
        width: '100%', // ความกว้างเต็มพื้นที่
        height: 46, // ความสูงช่องกรอก
        borderWidth: 1, // ความหนาขอบ
        borderColor: '#E2E8F0', // สีขอบ
        borderRadius: 10, // มุมโค้ง
        paddingHorizontal: 14, // ระยะห่างซ้ายขวาภายใน
        fontSize: 14, // ขนาดตัวอักษร
        color: '#1E293B', // สีตัวอักษร
        backgroundColor: '#F8FAFC', // สีพื้นหลังช่องกรอก
    },
    rowTwoCol: { flexDirection: 'row', justifyContent: 'space-between' }, // แถวแบ่ง 2 คอลัมน์ซ้ายขวา

    genderRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', marginTop: 4 }, // แถวปุ่มเลือกเพศ
    genderBtn: {
        width: '23%', // ความกว้างปุ่มละ 23%
        height: 40, // ความสูงปุ่ม
        borderWidth: 1, // ความหนาขอบ
        borderColor: '#E2E8F0', // สีขอบ
        borderRadius: 8, // มุมโค้ง
        justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
        alignItems: 'center', // จัดกึ่งกลางแนวนอน
        backgroundColor: '#F8FAFC', // พื้นหลังปกติ
    },
    genderBtnActive: { backgroundColor: '#2C4A6F', borderColor: '#2C4A6F' }, // สีปุ่มตอนถูกเลือก
    genderText: { fontSize: 12, color: '#64748B', fontWeight: '500' }, // ตัวอักษรปุ่มปกติ
    genderTextActive: { color: '#FFF', fontWeight: 'bold' }, // ตัวอักษรปุ่มตอนถูกเลือก

    saveBtn: {
        width: '100%', // ความกว้างเต็มพื้นที่
        height: 48, // ความสูงปุ่ม
        backgroundColor: '#2C4A6F', // สีปุ่มบันทึก
        borderRadius: 12, // มุมโค้ง
        justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
        alignItems: 'center', // จัดกึ่งกลางแนวนอน
        marginBottom: 10, // ระยะห่างด้านล่าง
        marginTop: 10, // ระยะห่างด้านบน
    },
    saveBtnText: { color: '#FFF', fontSize: 15, fontWeight: 'bold' }, // ตัวอักษรปุ่มบันทึก
    cancelBtn: {
        width: '100%', // ความกว้างเต็มพื้นที่
        height: 48, // ความสูงปุ่ม
        backgroundColor: '#F1F5F9', // สีปุ่มยกเลิก
        borderRadius: 12, // มุมโค้ง
        justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
        alignItems: 'center', // จัดกึ่งกลางแนวนอน
    },
    cancelBtnText: { color: '#64748B', fontSize: 15, fontWeight: '600' }, // ตัวอักษรปุ่มยกเลิก
});