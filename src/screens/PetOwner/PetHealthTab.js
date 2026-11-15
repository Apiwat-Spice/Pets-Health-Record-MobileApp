import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { WeightChart, ServiceBarChart } from './PetCharts';
import { formatWeight, formatThaiDate, translateTitle } from './PetUtils';

// Component แสดงกราฟน้ำหนัก สถิติบริการ และ Timeline ประวัติการรักษา
export default function PetHealthTab({ weightTrend, stats, history = [], navigation }) {
  // State เก็บหมวดหมู่บริการที่เลือกกรองในประวัติการรักษา
  const [selectedFilter, setSelectedFilter] = useState('all');

  // เตรียมข้อมูลสถิติแต่ละหมวดหมู่สำหรับส่งให้กราฟแท่ง
  const serviceBarItems = [
    { label: 'ตรวจสุขภาพ', count: stats?.checkup || 0 },
    { label: 'ฉีดวัคซีน', count: stats?.vaccine || 0 },
    { label: 'ตรวจรักษา', count: stats?.consultation || 0 },
    { label: 'ทำหมัน', count: stats?.neuter || 0 },
    { label: 'อาบน้ำ/ฝาก', count: stats?.grooming || 0 },
  ];

  // ตัวเลือกปุ่มกรองหมวดหมู่ประวัติการรักษา
  const filterOptions = [
    { key: 'all', label: 'ทั้งหมด' },
    { key: 'checkup', label: 'ตรวจสุขภาพ' },
    { key: 'vaccine', label: 'ฉีดวัคซีน' },
    { key: 'consultation', label: 'ตรวจรักษา' },
    { key: 'neuter', label: 'ทำหมัน' },
    { key: 'grooming', label: 'อาบน้ำ/ฝาก' },
  ];

  // ฟังก์ชันแปลรหัสหมวดหมู่เป็นชื่อภาษาไทย
  const translateCategory = (category) => {
    switch (category) {
      case 'checkup': return 'ตรวจสุขภาพ';
      case 'vaccine': return 'ฉีดวัคซีน';
      case 'consultation': return 'ตรวจรักษา';
      case 'neuter': return 'ทำหมัน';
      case 'grooming': return 'อาบน้ำ/ฝากเลี้ยง';
      default: return category || 'ทั่วไป';
    }
  };

  // กรองรายการประวัติการรักษาตามหมวดหมู่ที่เลือก
  const filteredHistory = (history || []).filter((item) => {
    if (selectedFilter === 'all') return true;
    return item.category === selectedFilter;
  });

  // ส่วนของ UI
  return (
    <View style={{ flex: 1 }}>
      {/* 1. กราฟแนวโน้มน้ำหนัก */}
      <View style={styles.card}>
        <View style={styles.chartTitleRow}>
          <Feather name="trending-up" size={18} color="#4AAED9" />
          <Text style={styles.chartTitle}> แนวโน้มน้ำหนัก</Text>
        </View>
        <WeightChart data={weightTrend} />
      </View>

      {/* 2. สถิติการรับบริการ */}
      <View style={styles.card}>
        <View style={styles.chartTitleRow}>
          <MaterialCommunityIcons name="heart-pulse" size={20} color="#3AA384" />
          <Text style={styles.chartTitle}> สถิติการรับบริการ(ทั้งหมด)</Text>
        </View>
        <ServiceBarChart items={serviceBarItems} />
      </View>

      {/* 3. ประวัติการรักษาทั้งหมด */}
      <View style={styles.card}>
        <View style={styles.chartTitleRow}>
          <MaterialCommunityIcons name="pulse" size={20} color="#2F80ED" />
          <Text style={[styles.chartTitle, { color: '#2F80ED' }]}> ประวัติการรักษาทั้งหมด</Text>
        </View>

        {/* ปุ่ม Filter Chips แนวนอน */}
        <View style={styles.filterContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 4 }}>
            {filterOptions.map((option) => (
              <TouchableOpacity
                key={option.key}
                style={[
                  styles.filterChip,
                  selectedFilter === option.key && styles.filterChipActive,
                ]}
                onPress={() => setSelectedFilter(option.key)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    selectedFilter === option.key && styles.filterChipTextActive,
                  ]}
                >
                  {option.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* แสดงผลรายการประวัติแบบ Timeline */}
        {filteredHistory.length === 0 ? (
          <Text style={styles.emptyText}>ไม่พบประวัติการรักษาในหมวดหมู่นี้</Text>
        ) : (
          filteredHistory.map((h, index) => {
            const isFirst = index === 0; // เช็คว่าเป็นรายการแรกของ Timeline หรือไม่
            const isLast = index === filteredHistory.length - 1; // เช็คว่าเป็นรายการสุดท้ายหรือไม่
            const formattedWeight = formatWeight(h.weight); // จัดรูปแบบน้ำหนักที่ชั่งในครั้งนั้น
            const hasValidWeight = formattedWeight !== '-' && Number(h.weight) > 0; // เช็คว่ามีการบันทึกน้ำหนักไว้ไหม

            return (
              <View key={index} style={styles.timelineRow}>
                {/* เส้นและจุด Timeline ทางซ้าย */}
                <View style={styles.timelineGraphic}>
                  <View
                    style={[
                      styles.timelineLine,
                      isFirst && { top: 22 },
                      isLast && { bottom: '50%' },
                    ]}
                  />
                  <View style={styles.timelineDot} />
                </View>

                {/* การ์ดประวัติการรักษา */}
                <TouchableOpacity
                  style={styles.historyCardItem}
                  activeOpacity={0.8}
                  onPress={() => {
                    if (h.visit_id && navigation) {
                      navigation.navigate('VisitDetail', { visitId: h.visit_id }); // เปิดหน้ารายละเอียดการรักษา
                    }
                  }}
                >
                  {/* แถวบน: ชื่อรายการรักษา และ ป้ายหมวดหมู่ */}
                  <View style={styles.historyTopRow}>
                    <Text style={styles.historyName}>
                      {translateTitle(h.title, 'ประวัติการรักษา')}
                    </Text>
                    <View style={styles.categoryBadge}>
                      <Text style={styles.categoryBadgeText}>
                        {translateCategory(h.category)}
                      </Text>
                    </View>
                  </View>

                  {/* ป้ายแสดงน้ำหนักที่วัดได้ในการตรวจครั้งนั้น */}
                  <View style={styles.metaRow}>
                    <View style={styles.weightBadge}>
                      <MaterialCommunityIcons name="scale-bathroom" size={13} color="#2563EB" style={{ marginRight: 4 }} />
                      <Text style={styles.weightText}>
                        {hasValidWeight ? formattedWeight : 'ไม่ได้ชั่งน้ำหนัก'}
                      </Text>
                    </View>
                  </View>

                  {/* กล่องรายละเอียดอาการหรือผลการวินิจฉัย */}
                  <View style={styles.historyDetailBox}>
                    <Text style={styles.historyDetailText}>
                      {h.diagnosis || h.symptoms || h.treatment || 'ไม่มีข้อมูลรายละเอียด'}
                    </Text>
                  </View>

                  {/* แถวล่าง: วันที่ คลินิก และชื่อสัตวแพทย์ */}
                  <View style={styles.historyBottomRow}>
                    <View style={styles.dateTimeContainer}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Feather name="calendar" size={12} color="#64748B" style={{ marginRight: 4 }} />
                        <Text style={styles.historyDateText}>
                          {formatThaiDate(h.visit_date)} {h.visit_time ? `• ${h.visit_time.substring(0, 5)} น.` : ''}
                        </Text>
                      </View>
                      <Text style={styles.clinicNameText}>
                        {h.clinic_name || 'Happy Paws Clinic'}
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={styles.vetBadge}>
                        <Text style={styles.vetBadgeText}>
                          {h.vet_name ? h.vet_name : 'ไม่ระบุสัตวแพทย์'}
                        </Text>
                      </View>
                      <Feather name="chevron-right" size={16} color="#0056D2" style={{ marginLeft: 4 }} />
                    </View>
                  </View>
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </View>
    </View>
  );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFF', // พื้นหลังการ์ดสีขาว
    borderRadius: 14, // มุมโค้ง
    padding: 16, // ระยะห่างภายใน
    marginBottom: 14, // ระยะห่างด้านล่าง
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#E2E8F0', // สีขอบ
    elevation: 1, // เงาบน Android
  },
  chartTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 }, // แถวหัวข้อการ์ดพร้อมไอคอน
  chartTitle: { fontSize: 15, fontWeight: 'bold', color: '#20435C' }, // ตัวอักษรหัวข้อการ์ด

  filterContainer: { marginBottom: 14 }, // กล่องแถบตัวกรองหมวดหมู่
  filterChip: {
    paddingHorizontal: 16, // ระยะห่างซ้ายขวา
    paddingVertical: 8, // ระยะห่างบนล่าง
    borderRadius: 20, // มุมโค้งมน
    backgroundColor: '#F1F5F9', // สีพื้นหลังปุ่มปกติ
    marginRight: 8, // ระยะห่างระหว่างปุ่ม
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#E2E8F0', // สีขอบ
    justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
    alignItems: 'center', // จัดกึ่งกลางแนวนอน
  },
  filterChipActive: {
    backgroundColor: '#2F80ED', // สีพื้นหลังปุ่มตอนถูกเลือก
    borderColor: '#2F80ED', // สีขอบตอนถูกเลือก
  },
  filterChipText: { fontSize: 12, color: '#64748B', fontWeight: '600' }, // ตัวอักษรปุ่มปกติ
  filterChipTextActive: { color: '#FFFFFF', fontWeight: 'bold' }, // ตัวอักษรปุ่มตอนถูกเลือก

  timelineRow: {
    flexDirection: 'row', // จัดเส้น Timeline ซ้ายคู่กับการ์ดขวา
    position: 'relative', // อ้างอิงตำแหน่งเส้นตั้ง
    marginBottom: 12, // ระยะห่างระหว่างรายการ
  },
  timelineGraphic: {
    width: 20, // ความกว้างคอลัมน์เส้น Timeline
    alignItems: 'center', // จัดจุดวงกลมกึ่งกลางแนวนอน
    marginRight: 10, // ระยะห่างจาก์ดขวา
    position: 'relative',
  },
  timelineDot: {
    width: 10, // ความกว้างจุดวงกลม
    height: 10, // ความสูงจุดวงกลม
    borderRadius: 5, // มุมโค้งวงกลม
    backgroundColor: '#2F80ED', // สีจุดวงกลม
    marginTop: 18, // ระยะห่างจากด้านบน
    zIndex: 2, // วางซ้อนทับเส้นแนวตั้ง
    borderWidth: 2, // ขอบสีขาวรอบจุด
    borderColor: '#FFFFFF',
  },
  timelineLine: {
    position: 'absolute', // เส้นเชื่อมแนวตั้ง
    top: 0,
    bottom: -12,
    width: 2, // ความหนาเส้น
    backgroundColor: '#CBD5E1', // สีเส้นเทาอ่อน
    left: 9, // จัดให้อยู่กึ่งกลางจุด
    zIndex: 1,
  },

  historyCardItem: {
    flex: 1, // ขยายเต็มพื้นที่ฝั่งขวา
    borderWidth: 1, // ความหนาขอบ
    borderColor: '#E8F1F5', // สีขอบ
    borderRadius: 12, // มุมโค้ง
    padding: 14, // ระยะห่างภายใน
    backgroundColor: '#FFFFFF', // พื้นหลังสีขาว
    shadowColor: '#000', // สีเงา
    shadowOpacity: 0.03, // ความจางเงา
    shadowRadius: 3, // รัศมีเงา
    elevation: 1, // เงาบน Android
  },
  historyTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, // แถวบนของการ์ดประวัติ
  historyName: { fontSize: 15, fontWeight: 'bold', color: '#2F80ED', flex: 1, marginRight: 8 }, // ชื่อบริการรักษา
  categoryBadge: { backgroundColor: '#E0F2FE', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 }, // ป้ายหมวดหมู่สีฟ้าอ่อน
  categoryBadgeText: { color: '#0056D2', fontSize: 10, fontWeight: 'bold' }, // ตัวอักษรป้ายหมวดหมู่

  metaRow: { flexDirection: 'row', marginTop: 6 }, // แถวป้ายน้ำหนัก
  weightBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }, // ป้ายน้ำหนัก
  weightText: { fontSize: 11, fontWeight: 'bold', color: '#2563EB' }, // ตัวเลขน้ำหนัก

  historyDetailBox: { backgroundColor: '#F8FAFC', padding: 10, borderRadius: 8, marginVertical: 8, borderWidth: 1, borderColor: '#F1F5F9' }, // กล่องรายละเอียดอาการ/วินิจฉัย
  historyDetailText: { fontSize: 12, color: '#475569' }, // ข้อความรายละเอียด

  historyBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 4 }, // แถวล่างของการ์ดประวัติ
  dateTimeContainer: { flex: 1, marginRight: 8 }, // กล่องวันเวลาและชื่อคลินิกฝั่งซ้าย
  historyDateText: { fontSize: 11, color: '#64748B', fontWeight: '500' }, // ตัวอักษรวันที่และเวลา
  clinicNameText: { fontSize: 11, color: '#0056D2', fontWeight: 'bold', marginTop: 2 }, // ชื่อคลินิก

  vetBadge: { backgroundColor: '#D1EFFF', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }, // ป้ายชื่อสัตวแพทย์
  vetBadgeText: { color: '#0284C7', fontSize: 11, fontWeight: 'bold' }, // ตัวอักษรชื่อสัตวแพทย์
  emptyText: { textAlign: 'center', color: '#9AA7B0', fontSize: 13, paddingVertical: 24 }, // ข้อความตอนไม่พบประวัติ
});