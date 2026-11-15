import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, Pressable, ActivityIndicator, Alert, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { API_URL } from '../../config';

// ฟังก์ชันแปลงวันที่จากฐานข้อมูลให้อยู่ในรูปแบบวันที่ภาษาไทย (เช่น 15 พ.ย. 2569)
const formatThaiDate = (dateString) => {
    if (!dateString) return '-';
    const datePart = String(dateString).split('T')[0].split(' ')[0]; // ตัดเฉพาะส่วนวันที่ YYYY-MM-DD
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

    const thaiYear = year < 2400 ? year + 543 : year; // แปลงปี ค.ศ. เป็น พ.ศ.
    return `${day} ${thaiMonths[monthIndex]} ${thaiYear}`;
};

// Component หลักของหน้ารายละเอียดประวัติการรักษาแต่ละครั้ง
export default function VisitDetail({ navigation, route }) {
    const { visitId } = route.params || {}; // รับรหัสประวัติการรักษาที่ส่งมาจากหน้าก่อนหน้า
    const [visitData, setVisitData] = useState(null); // เก็บข้อมูลรายละเอียดการรักษาทั้งหมด
    const [loading, setLoading] = useState(true); // สถานะกำลังโหลดข้อมูล

    // โหลดข้อมูลรายละเอียดการรักษาเมื่อเปิดหน้านี้
    useEffect(() => {
        fetchVisitDetail();
    }, []);

    // ฟังก์ชันดึงข้อมูลรายละเอียดบันทึกการรักษาจาก API
    const fetchVisitDetail = async () => {
        try {
            const response = await fetch(`${API_URL}/visit-records/${visitId}`); // ยิง API ขอข้อมูลบันทึกการรักษา
            if (response.ok) {
                const data = await response.json();
                setVisitData(data); // บันทึกข้อมูลลง State
            } else {
                Alert.alert('แจ้งเตือน', 'ไม่สามารถโหลดข้อมูลรายละเอียดการรักษาได้');
            }
        } catch (error) {
            console.log('Error fetching visit detail:', error);
        } finally {
            setLoading(false); // ปิดตัวหมุนโหลดข้อมูล
        }
    };

    // แสดงตัวหมุนกลางหน้าจอระหว่างรอโหลดข้อมูล
    if (loading) {
        return (
            <View style={styles.loaderContainer}>
                <ActivityIndicator size="large" color="#0056D2" />
            </View>
        );
    }

    // ฟังก์ชันแปลชื่อหัวข้อบริการจากภาษาอังกฤษเป็นภาษาไทย
    const translateTitle = (title) => {
        switch (title) {
            case 'Health Checkup': return 'ตรวจสุขภาพประจำปี';
            case 'Vaccination': return 'ฉีดวัคซีน';
            case 'Sick Visit / Consultation': return 'ตรวจรักษาอาการป่วย';
            case 'Spay / Neuter': return 'ทำหมัน';
            case 'Grooming / Boarding': return 'อาบน้ำตัดขน / ฝากเลี้ยง';
            default: return title || 'บันทึกการรักษา';
        }
    };

    // จัดเตรียมชื่อสัตวแพทย์ผู้ทำการรักษาสำหรับแสดงผล
    const vetDisplayName = visitData?.vet_name || (visitData?.vets?.first_name
        ? `${visitData.vets.first_name} ${visitData.vets.last_name || ''}`.trim()
        : 'ไม่ระบุรายชื่อสัตวแพทย์');

    // จัดเตรียมชื่อเจ้าหน้าที่ผู้บันทึกข้อมูลสำหรับแสดงผล
    const staffDisplayName = visitData?.staff_name || (visitData?.clinic_staff?.first_name
        ? `${visitData.clinic_staff.first_name} ${visitData.clinic_staff.last_name || ''}`.trim()
        : 'เจ้าหน้าที่คลินิก');

    // ส่วนของ UI
    return (
        <SafeAreaView style={styles.container}>
            {/* แถบ Header ด้านบน */}
            <View style={styles.header}>
                <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Feather name="arrow-left" size={24} color="#FFF" />
                </Pressable>
                <Text style={styles.headerTitle}>รายละเอียดประวัติการรักษา</Text>
            </View>

            <ScrollView contentContainerStyle={styles.contentContainer}>

                {/* ส่วนที่ 1: ข้อมูลทั่วไป */}
                <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>ข้อมูลการเข้ารับบริการ</Text>

                    <View style={styles.rowItem}>
                        <Text style={styles.label}>หัวข้อการรักษา</Text>
                        <Text style={styles.value}>{translateTitle(visitData?.appointments?.title || visitData?.title)}</Text>
                    </View>

                    <View style={styles.rowItem}>
                        <Text style={styles.label}>วันที่เข้ารับบริการ</Text>
                        <Text style={styles.value}>{formatThaiDate(visitData?.visit_date)} {visitData?.visit_time ? `เวลา ${visitData.visit_time.substring(0, 5)} น.` : ''}</Text>
                    </View>

                    <View style={styles.rowItem}>
                        <Text style={styles.label}>น้ำหนักตัวขณะตรวจ</Text>
                        <Text style={styles.value}>{visitData?.weight ? `${visitData.weight} กก.` : 'ไม่ระบุ'}</Text>
                    </View>
                </View>

                {/* ส่วนที่ 2: ผลการตรวจและวินิจฉัย */}
                <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>ผลการตรวจวินิจฉัย</Text>

                    <View style={styles.blockItem}>
                        <Text style={styles.subLabel}>อาการเบื้องต้น / อาการที่พบ</Text>
                        <Text style={styles.blockValue}>{visitData?.symptoms || 'ไม่มีข้อมูลอาการ'}</Text>
                    </View>

                    <View style={styles.blockItem}>
                        <Text style={styles.subLabel}>การวินิจฉัยโรค (Diagnosis)</Text>
                        <Text style={styles.blockValue}>{visitData?.diagnosis || 'ไม่มีข้อมูลการวินิจฉัย'}</Text>
                    </View>

                    <View style={styles.blockItem}>
                        <Text style={styles.subLabel}>แนวทางการรักษา (Treatment)</Text>
                        <Text style={styles.blockValue}>{visitData?.treatment || 'ไม่มีข้อมูลการรักษา'}</Text>
                    </View>

                    <View style={styles.blockItem}>
                        <Text style={styles.subLabel}>บันทึกเพิ่มเติม / คำแนะนำจากสัตวแพทย์</Text>
                        <Text style={styles.blockValue}>{visitData?.note || 'ไม่มีคำแนะนำเพิ่มเติม'}</Text>
                    </View>
                </View>

                {/* ส่วนที่ 3: บุคลากรผู้ดูแล (พร้อม Avatar ขนาด 40px) */}
                <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>ผู้รับผิดชอบเคส</Text>

                    {/* สัตวแพทย์ */}
                    <View style={styles.personRow}>
                        <View style={styles.avatarCircle}>
                            {visitData?.vet_image_url ? (
                                <Image source={{ uri: visitData.vet_image_url }} style={styles.avatarImage} />
                            ) : (
                                <Feather name="user" size={18} color="#0056D2" />
                            )}
                        </View>
                        <View style={styles.personInfo}>
                            <Text style={styles.personRoleLabel}>สัตวแพทย์ผู้ทำการรักษา</Text>
                            <Text style={styles.personNameText}>{vetDisplayName}</Text>
                        </View>
                    </View>

                    <View style={styles.personDivider} />

                    {/* เจ้าหน้าที่ผู้บันทึกข้อมูล */}
                    <View style={styles.personRow}>
                        <View style={[styles.avatarCircle, { backgroundColor: '#F1F5F9' }]}>
                            {visitData?.staff_image_url ? (
                                <Image source={{ uri: visitData.staff_image_url }} style={styles.avatarImage} />
                            ) : (
                                <Feather name="user-check" size={18} color="#64748B" />
                            )}
                        </View>
                        <View style={styles.personInfo}>
                            <Text style={styles.personRoleLabel}>เจ้าหน้าที่ผู้บันทึกข้อมูล</Text>
                            <Text style={styles.personNameText}>{staffDisplayName}</Text>
                        </View>
                    </View>
                </View>

            </ScrollView>
        </SafeAreaView>
    );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#EAF4F4' }, // พื้นหลังหลักสีฟ้าอมเขียวอ่อน
    loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' }, // จัดตัวหมุนกลางหน้าจอ
    header: {
        backgroundColor: '#0056D2', // สีแถบส่วนหัวสีน้ำเงิน
        padding: 20,
        paddingTop: 20,
        flexDirection: 'row', // จัดปุ่มย้อนกลับและหัวข้อแนวนอน
        alignItems: 'center' // จัดกึ่งกลางแนวตั้ง
    },
    backButton: { marginRight: 15 }, // ระยะห่างด้านขวาปุ่มย้อนกลับ
    headerTitle: { color: '#FFF', fontSize: 20, fontWeight: 'bold' }, // ตัวอักษรหัวข้อหน้าจอ
    contentContainer: { padding: 15, paddingBottom: 30 }, // ระยะห่างรอบเนื้อหาภายใน ScrollView

    sectionCard: {
        backgroundColor: '#FFF', // พื้นหลังการ์ดสีขาว
        borderRadius: 12, // มุมโค้ง
        padding: 16, // ระยะห่างภายใน
        marginBottom: 15, // ระยะห่างระหว่างการ์ด
        shadowColor: '#000', // สีเงา
        shadowOpacity: 0.05, // ความจางเงา
        shadowRadius: 3, // รัศมีเงา
        elevation: 2 // เงาบน Android
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#0056D2', // สีน้ำเงินเข้ม
        marginBottom: 12,
        borderBottomWidth: 1, // เส้นคั่นใต้หัวข้อการ์ด
        borderBottomColor: '#F0F0F0',
        paddingBottom: 6
    },

    rowItem: {
        flexDirection: 'row', // จัดป้ายชื่อซ้ายและค่าข้อมูลขวาแนวนอน
        justifyContent: 'space-between', // กระจายชิดซ้ายและขวา
        alignItems: 'flex-start',
        marginBottom: 12
    },
    label: { fontSize: 13, color: '#666', flex: 1, marginRight: 10 }, // ป้ายหัวข้อฝั่งซ้าย
    value: { fontSize: 13, color: '#333', fontWeight: '500', flex: 1.2, textAlign: 'right' }, // ค่าข้อมูลฝั่งขวา

    blockItem: { marginBottom: 14 }, // กล่องแสดงรายละเอียดแบบเต็มความกว้าง
    subLabel: { fontSize: 13, fontWeight: '600', color: '#0056D2', marginBottom: 4 }, // หัวข้อย่อยของผลการตรวจ
    blockValue: {
        fontSize: 13,
        color: '#333',
        backgroundColor: '#F8FBFF', // พื้นหลังกล่องข้อความสีฟ้าอ่อนมาก
        padding: 10,
        borderRadius: 8, // มุมโค้ง
        borderWidth: 1, // ขอบบาง
        borderColor: '#EAF4F4',
        lineHeight: 18 // ระยะห่างระหว่างบรรทัดให้อ่านง่าย
    },

    // สไตล์ วงกลมรูปบุคลากร (Avatar 40px)
    personRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 }, // แถวแสดงรูปและชื่อบุคลากร
    avatarCircle: {
        width: 40, // ความกว้างวงกลมรูป
        height: 40, // ความสูงวงกลมรูป
        borderRadius: 20, // มุมโค้งวงกลม
        backgroundColor: '#EBF3FA', // สีพื้นหลังตอนไม่มีรูป
        justifyContent: 'center', // จัดไอคอนกึ่งกลางแนวตั้ง
        alignItems: 'center', // จัดไอคอนกึ่งกลางแนวนอน
        marginRight: 12, // ระยะห่างด้านขวา
        borderWidth: 1,
        borderColor: '#E2E8F0',
        overflow: 'hidden' // ตัดส่วนเกินรูปภาพ
    },
    avatarImage: { width: '100%', height: '100%' }, // รูปโปรไฟล์เต็มกรอบวงกลม
    personInfo: { flex: 1 }, // กล่องข้อความตำแหน่งและชื่อ
    personRoleLabel: { fontSize: 11, color: '#666', fontWeight: '500' }, // ป้ายตำแหน่งบุคลากร
    personNameText: { fontSize: 13, color: '#333', fontWeight: 'bold', marginTop: 1 }, // ชื่อ-นามสกุลบุคลากร
    personDivider: { height: 1, backgroundColor: '#F0F0F0', marginVertical: 10 } // เส้นคั่นระหว่างสัตวแพทย์กับเจ้าหน้าที่
});