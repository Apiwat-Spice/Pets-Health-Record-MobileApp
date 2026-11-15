import { StyleSheet, Text, View, Image, TouchableOpacity, FlatList, RefreshControl, Linking, Alert } from 'react-native';
import { Feather } from '@expo/vector-icons';

// Component แสดงรายละเอียดและการติดต่อของคลินิก
export default function ClinicsTab({ clinics, refreshing, onRefresh, onBookAppointment, onCallClinic }) {
    // ฟังก์ชันตัดวินาทีออกจากเวลาเปิด-ปิด
    const formatTime = (timeString) => timeString ? timeString.substring(0, 5) : '-';

    // ฟังก์ชันเปิดลิงก์ Google Maps หรือสร้าง URL จากพิกัด
    const handleOpenMap = (item) => {
        let url = item.google_map_url; // ดึงลิงก์ Google Maps จากข้อมูลคลินิก

        if (!url && item.latitude && item.longitude) { // ถ้าไม่มีลิงก์ตรง แต่มีพิกัดละติจูด/ลองจิจูด
            url = `https://www.google.com/maps/search/?api=1&query=${item.latitude},${item.longitude}`; // สร้างลิงก์ค้นหาพิกัดบน Google Maps
        }

        if (url) { // ถ้ามีลิงก์แผนที่พร้อมใช้งาน
            Linking.openURL(url).catch(() => { // สั่งเปิดแอปแผนที่หรือเบราว์เซอร์
                Alert.alert('แจ้งเตือน', 'ไม่สามารถเปิดแอปพลิเคชันแผนที่ได้'); // แจ้งเตือนหากเปิดไม่ได้
            });
        } else {
            Alert.alert('แจ้งเตือน', 'ยังไม่ได้ระบุตำแหน่งแผนที่ของคลินิกนี้'); // แจ้งเตือนหากไม่มีข้อมูลพิกัด
        }
    };

    // ฟังก์ชันสร้างการ์ดแสดงข้อมูลคลินิกแต่ละรายการ
    const renderClinicCard = ({ item }) => {
        // รวมชิ้นส่วนที่อยู่ทั้งหมดเข้าด้วยกัน
        const fullAddress = [
            item.address_line || item.address, // บ้านเลขที่/ถนน
            item.subdistrict ? `ต.${item.subdistrict}` : '', // ตำบล
            item.district ? `อ.${item.district}` : '', // อำเภอ
            item.province ? `จ.${item.province}` : '', // จังหวัด
            item.postal_code || '' // รหัสไปรษณีย์
        ].filter(Boolean).join(' ') || 'ไม่มีข้อมูลที่อยู่';

        const hasMapData = Boolean(item.google_map_url || (item.latitude && item.longitude)); // เช็คว่ามีข้อมูลแผนที่หรือไม่

        return (
            <View style={styles.card}>
                {/* รูปภาพและป้ายสถานะคลินิก */}
                <View style={styles.imageContainer}>
                    <Image
                        source={
                            item.profile_image_url && item.profile_image_url !== ''
                                ? { uri: item.profile_image_url }
                                : require('../../../src/public/pictures/background-welcome.png')
                        }
                        style={styles.clinicImage}
                        resizeMode="cover"
                    />
                    <View style={styles.badgeOverlay}>
                        <Feather name="check-circle" size={13} color="#FFF" />
                        <Text style={styles.badgeText}> คลินิกพาร์ทเนอร์</Text>
                    </View>
                </View>

                {/* ชื่อคลินิกและรายละเอียดบริการ */}
                <View style={styles.titleContainer}>
                    <Text style={styles.clinicName}>{item.clinic_name || 'คลินิกรักษาสัตว์'}</Text>
                    <Text style={styles.clinicTagline}>บริการตรวจรักษาโรคทั่วไป ฉีดวัคซีน และดูแลสัตว์เลี้ยงครบวงจร</Text>
                </View>

                <View style={styles.divider} />

                {/* ข้อมูลรายละเอียด */}
                <View style={styles.infoSection}>
                    {/* แถวเวลาเปิดให้บริการ */}
                    <View style={styles.infoRow}>
                        <View style={styles.iconWrapper}>
                            <Feather name="clock" size={16} color="#0056D2" />
                        </View>
                        <View style={styles.infoTextGroup}>
                            <Text style={styles.infoLabel}>เวลาเปิดให้บริการ</Text>
                            <Text style={styles.infoValue}>
                                เปิดทุกวัน: {formatTime(item.open_time)} - {formatTime(item.close_time)} น.
                            </Text>
                        </View>
                    </View>

                    {/* แถวที่อยู่สถานพยาบาล */}
                    <View style={styles.infoRow}>
                        <View style={styles.iconWrapper}>
                            <Feather name="map-pin" size={16} color="#0056D2" />
                        </View>
                        <View style={styles.infoTextGroup}>
                            <Text style={styles.infoLabel}>ที่อยู่ตั้งสถานพยาบาล</Text>
                            <Text style={styles.infoValue} numberOfLines={2}>{fullAddress}</Text>
                        </View>
                    </View>

                    {/* แถบเปิดแผนที่ Google Maps */}
                    <TouchableOpacity
                        style={styles.infoRow}
                        onPress={() => handleOpenMap(item)}
                        activeOpacity={0.7}
                        disabled={!hasMapData}
                    >
                        <View style={[styles.iconWrapper, { backgroundColor: '#E0F2FE' }]}>
                            <Feather name="navigation" size={16} color="#0284C7" />
                        </View>
                        <View style={styles.infoTextGroup}>
                            <Text style={styles.infoLabel}>แผนที่และการนำทาง</Text>
                            <View style={styles.mapLinkRow}>
                                <Text style={[styles.infoValue, { color: hasMapData ? '#0284C7' : '#94A3B8', fontWeight: '600' }]}>
                                    {hasMapData ? 'ดูเส้นทางบน Google Maps' : 'ยังไม่ได้ระบุตำแหน่งแผนที่'}
                                </Text>
                                {hasMapData && <Feather name="chevron-right" size={16} color="#0284C7" style={{ marginLeft: 2 }} />}
                            </View>
                        </View>
                    </TouchableOpacity>

                    {/* แถวเบอร์โทรศัพท์ติดต่อ */}
                    <View style={styles.infoRow}>
                        <View style={styles.iconWrapper}>
                            <Feather name="phone" size={16} color="#0056D2" />
                        </View>
                        <View style={styles.infoTextGroup}>
                            <Text style={styles.infoLabel}>เบอร์โทรศัพท์ติดต่อ</Text>
                            <Text style={styles.infoValue}>{item.phone || 'ยังไม่ระบุเบอร์โทรศัพท์'}</Text>
                        </View>
                    </View>
                </View>

                {/* แถบปุ่มแอ็กชันด้านล่าง */}
                <View style={styles.buttonContainer}>
                    {/* ปุ่มทำรายการนัดหมาย */}
                    <TouchableOpacity
                        style={styles.bookButton}
                        onPress={() => onBookAppointment(item)}
                        activeOpacity={0.8}
                    >
                        <Feather name="calendar" size={18} color="#FFF" style={{ marginRight: 8 }} />
                        <Text style={styles.bookButtonText}>ทำรายการนัดหมาย</Text>
                    </TouchableOpacity>

                    {/* ปุ่มไอคอนแผนที่ */}
                    <TouchableOpacity
                        style={[styles.iconBtn, { backgroundColor: '#E0F2FE', borderColor: '#BAE6FD' }]}
                        onPress={() => handleOpenMap(item)}
                        activeOpacity={0.8}
                    >
                        <Feather name="map-pin" size={18} color="#0284C7" />
                    </TouchableOpacity>

                    {/* ปุ่มไอคอนโทรออก */}
                    <TouchableOpacity
                        style={[styles.iconBtn, { backgroundColor: '#F0F4F8', borderColor: '#D0E1FD', marginRight: 0 }]}
                        onPress={() => onCallClinic(item.phone)}
                        activeOpacity={0.8}
                    >
                        <Feather name="phone-call" size={18} color="#0056D2" />
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    // ส่วนของ UI แสดงรายการคลินิก
    return (
        <FlatList
            data={clinics}
            keyExtractor={(item, index) => index.toString()}
            renderItem={renderClinicCard}
            contentContainerStyle={styles.listContainer}
            refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#0056D2']} tintColor="#0056D2" />
            }
        />
    );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
    listContainer: { paddingHorizontal: 20, paddingBottom: 25, paddingTop: 10 }, // ระยะห่างรอบรายการ

    card: {
        backgroundColor: '#FFF', // พื้นหลังการ์ด
        borderRadius: 20, // มุมโค้ง
        padding: 18, // ระยะห่างภายใน
        marginBottom: 20, // ระยะห่างด้านล่าง
        shadowColor: '#000', // สีเงา
        shadowOffset: { width: 0, height: 4 }, // ทิศทางเงา
        shadowOpacity: 0.06, // ความจางเงา
        shadowRadius: 8, // รัศมีเงา
        elevation: 3, // เงาบน Android
        borderWidth: 1, // ความหนาขอบ
        borderColor: '#EAF4F4' // สีขอบ
    },

    imageContainer: { position: 'relative', marginBottom: 14 }, // กล่องอ้างอิงป้ายสถานะบนรูป
    clinicImage: { width: '100%', height: 170, borderRadius: 14 }, // รูปปกคลินิก
    badgeOverlay: {
        position: 'absolute', // วางซ้อนมุมขวาบน
        top: 10, // ระยะห่างด้านบน
        right: 10, // ระยะห่างด้านขวา
        backgroundColor: 'rgba(9, 145, 66, 0.9)', // พื้นหลังสีเขียวโปร่งแสง
        flexDirection: 'row', // จัดไอคอนกับข้อความแนวนอน
        alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
        paddingHorizontal: 12, // ระยะห่างซ้ายขวา
        paddingVertical: 6, // ระยะห่างบนล่าง
        borderRadius: 14 // มุมโค้ง
    },
    badgeText: { color: '#FFF', fontSize: 11, fontWeight: 'bold' }, // ตัวอักษรป้ายสถานะ

    titleContainer: { alignItems: 'center', marginBottom: 10 }, // จัดชื่อคลินิกกึ่งกลาง
    clinicName: { fontSize: 20, fontWeight: 'bold', color: '#0056D2', textAlign: 'center', marginBottom: 4 }, // ชื่อคลินิก
    clinicTagline: { fontSize: 12, color: '#666', textAlign: 'center', paddingHorizontal: 10 }, // คำอธิบายบริการ

    divider: { height: 1, backgroundColor: '#F0F2F5', marginVertical: 12 }, // เส้นคั่นแนวนอน

    infoSection: { marginBottom: 15 }, // กลุ่มข้อมูลติดต่อ
    infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 }, // แถวข้อมูลแต่ละบรรทัด
    iconWrapper: {
        width: 34, // ความกว้างกล่องไอคอน
        height: 34, // ความสูงกล่องไอคอน
        borderRadius: 10, // มุมโค้ง
        backgroundColor: '#EAF4F4', // พื้นหลังไอคอน
        justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
        alignItems: 'center', // จัดกึ่งกลางแนวนอน
        marginRight: 12 // ระยะห่างด้านขวา
    },
    infoTextGroup: { flex: 1 }, // ขยายกล่องข้อความเต็มพื้นที่
    infoLabel: { fontSize: 11, color: '#888', marginBottom: 2 }, // หัวข้อข้อมูลย่อย
    infoValue: { fontSize: 13, color: '#333', fontWeight: '500', lineHeight: 18 }, // รายละเอียดข้อมูล
    mapLinkRow: { flexDirection: 'row', alignItems: 'center' }, // แถวลิงก์แผนที่

    buttonContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }, // แถวปุ่มด้านล่างการ์ด

    bookButton: {
        flex: 1, // ขยายเต็มพื้นที่ที่เหลือ
        backgroundColor: '#0056D2', // สีปุ่มหลัก
        flexDirection: 'row', // จัดไอคอนกับข้อความแนวนอน
        justifyContent: 'center', // จัดกึ่งกลางแนวนอน
        alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
        height: 46, // ความสูงปุ่ม
        borderRadius: 12, // มุมโค้ง
        marginRight: 8, // ระยะห่างด้านขวา
        shadowColor: '#0056D2', // สีเงา
        shadowOffset: { width: 0, height: 3 }, // ทิศทางเงา
        shadowOpacity: 0.2, // ความจางเงา
        shadowRadius: 4, // รัศมีเงา
        elevation: 2 // เงาบน Android
    },
    bookButtonText: { color: '#FFF', fontSize: 14, fontWeight: 'bold' }, // ตัวอักษรปุ่มนัดหมาย

    iconBtn: {
        width: 46, // ความกว้างปุ่มไอคอน
        height: 46, // ความสูงปุ่มไอคอน
        borderWidth: 1, // ความหนาขอบ
        justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
        alignItems: 'center', // จัดกึ่งกลางแนวนอน
        borderRadius: 12, // มุมโค้ง
        marginRight: 8 // ระยะห่างด้านขวา
    }
});