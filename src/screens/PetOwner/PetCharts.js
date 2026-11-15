import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Line, Polyline, Circle, Rect, Text as SvgText } from 'react-native-svg';

// อาเรย์ชื่อย่อเดือนภาษาไทย
const THAI_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

// ฟังก์ชันแปลงข้อความวันที่ YYYY-MM-DD เป็น Date Object
const parseDate = (s) => {
    const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); // แยกปี เดือน วัน เป็นตัวเลข
    return new Date(y, m - 1, d);
};

// คำนวณสเกลแกนน้ำหนัก (แกน Y) เป็นจำนวนเต็ม
const calculateNiceYScale = (maxW) => {
    const yMin = 0; // ค่าต่ำสุดของแกน Y เริ่มที่ 0
    const targetMax = Math.max(maxW, 1); // ค่าสูงสุดอ้างอิงอย่างน้อย 1
    const rawStep = targetMax / 3; // แบ่งช่วงสเกลเบื้องต้น 3 ช่วง

    let step = 1; // กำหนดระยะห่างแต่ละเส้นตารางให้เป็นเลขลงตัว
    if (rawStep <= 1) step = 1;
    else if (rawStep <= 2) step = 2;
    else if (rawStep <= 5) step = 5;
    else if (rawStep <= 10) step = 10;
    else if (rawStep <= 20) step = 20;
    else if (rawStep <= 30) step = 30;
    else step = Math.ceil(rawStep / 50) * 50;

    const yMax = Math.ceil(targetMax / step) * step || step * 3; // ปัดค่าสูงสุดของแกน Y ให้ลงตัวกับ step

    const ticks = []; // อาเรย์เก็บค่าตัวเลขบนแกน Y
    for (let val = 0; val <= yMax; val += step) {
        ticks.push(val);
    }

    return { yMin, yMax, ticks };
};

// Component กราฟเส้นแสดงแนวโน้มน้ำหนักสัตว์เลี้ยง
export function WeightChart({ data }) {
    // State เก็บความกว้างกราฟ ช่วงเวลาที่เลือก และจุดที่ผู้ใช้แตะดูค่า
    const [containerWidth, setContainerWidth] = useState(0); // ความกว้างของกล่องกราฟ
    const [filterRange, setFilterRange] = useState('6M'); // ช่วงเวลาที่เลือกดู ('3M', '6M', '1Y', 'ALL')
    const [selectedIndex, setSelectedIndex] = useState(null); // ลำดับจุดที่กำลังแตะเลือก

    const height = 200; // ความสูงของกราฟ
    const pad = { top: 28, right: 24, bottom: 32, left: 38 }; // ระยะขอบภายในพื้นที่วาดกราฟ

    // แปลงและเรียงลำดับข้อมูลน้ำหนักตามวันที่จากเก่าไปใหม่
    const allPoints = (data || [])
        .map((d) => ({ t: parseDate(d.date).getTime(), w: Number(d.weight), date: d.date }))
        .filter((p) => isFinite(p.w) && isFinite(p.t)) // คัดเฉพาะข้อมูลตัวเลขที่สมบูรณ์
        .sort((a, b) => a.t - b.t);

    // แสดงข้อความแจ้งเตือนหากยังไม่มีข้อมูลน้ำหนัก
    if (allPoints.length === 0) {
        return <Text style={styles.emptyText}>ยังไม่มีข้อมูลน้ำหนักจากการเข้ารับบริการ</Text>;
    }

    // กรองจุดข้อมูลตามช่วงเวลาที่ผู้ใช้เลือก (3 เดือน, 6 เดือน, 1 ปี, ทั้งหมด)
    const latestTime = allPoints[allPoints.length - 1].t; // เวลาของข้อมูลล่าสุด
    const filteredPoints = allPoints.filter((p) => {
        if (filterRange === '3M') {
            const threeMonthsAgo = latestTime - (90 * 24 * 60 * 60 * 1000);
            return p.t >= threeMonthsAgo;
        }
        if (filterRange === '6M') {
            const sixMonthsAgo = latestTime - (180 * 24 * 60 * 60 * 1000);
            return p.t >= sixMonthsAgo;
        }
        if (filterRange === '1Y') {
            const oneYearAgo = latestTime - (365 * 24 * 60 * 60 * 1000);
            return p.t >= oneYearAgo;
        }
        return true;
    });

    const rawPoints = filteredPoints.length > 0 ? filteredPoints : allPoints; // ใช้ข้อมูลที่กรองแล้ว (ถ้าไม่มีให้แสดงทั้งหมด)
    const n = rawPoints.length; // จำนวนจุดข้อมูลทั้งหมด

    const ws = rawPoints.map((p) => p.w); // ดึงค่าน้ำหนักทั้งหมดออกมา
    const maxW = Math.max(...ws); // หาน้ำหนักสูงสุด

    const { yMin, yMax, ticks } = calculateNiceYScale(maxW); // คำนวณสเกลแกน Y
    const range = yMax - yMin;

    const innerW = Math.max(containerWidth - pad.left - pad.right, 1); // ความกว้างพื้นที่วาดกราฟด้านใน
    const innerH = height - pad.top - pad.bottom; // ความสูงพื้นที่วาดกราฟด้านใน

    // ฟังก์ชันคำนวณพิกัดแนวนอน (แกน X)
    const getX = (p, index) => {
        if (n === 1) return pad.left + innerW / 2; // ถ้ามีจุดเดียวให้วางตรงกลาง
        return pad.left + (index / (n - 1)) * innerW;
    };

    // ฟังก์ชันคำนวณพิกัดแนวตั้ง (แกน Y)
    const getY = (w) => pad.top + innerH - ((w - yMin) / range) * innerH;

    // คำนวณพิกัด (cx, cy) ของทุกจุดบนกราฟ
    const points = rawPoints.map((p, i) => ({
        ...p,
        cx: getX(p, i),
        cy: getY(p.w)
    }));

    // ฟังก์ชันจัดรูปแบบป้ายวันที่ใต้แกน X
    const labelOf = (p) => {
        const d = parseDate(p.date);
        if (isNaN(d.getTime())) return p.date;

        const day = d.getDate();
        const month = THAI_MONTHS[d.getMonth()];

        if (filterRange === '1Y' || filterRange === 'ALL') { // แสดงปี พ.ศ. ย่อด้วยถ้าดูระยะ 1 ปีหรือทั้งหมด
            const thaiYearShort = (d.getFullYear() + 543).toString().slice(-2);
            return `${day} ${month} ${thaiYearShort}`;
        }

        return `${day} ${month}`;
    };

    // ตัวเลือกปุ่มกรองช่วงเวลา
    const filterOptions = [
        { key: '3M', label: '3 เดือน' },
        { key: '6M', label: '6 เดือน' },
        { key: '1Y', label: '1 ปี' },
        { key: 'ALL', label: 'ทั้งหมด' },
    ];

    // ส่วนของ UI กราฟน้ำหนัก
    return (
        <View style={styles.chartWrapper}>
            {/* แถวหัวข้อหน่วยน้ำหนักและปุ่มเลือกช่วงเวลา */}
            <View style={styles.headerRow}>
                <Text style={styles.unitTextLabel}>น้ำหนัก (กก.)</Text>

                <View style={styles.segmentedControl}>
                    {filterOptions.map((opt) => {
                        const isActive = filterRange === opt.key; // เช็คว่าปุ่มช่วงเวลานี้ถูกเลือกอยู่ไหม
                        return (
                            <TouchableOpacity
                                key={opt.key}
                                style={[styles.segmentBtn, isActive && styles.segmentBtnActive]}
                                onPress={() => {
                                    setFilterRange(opt.key);
                                    setSelectedIndex(null);
                                }}
                                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                                activeOpacity={0.7}
                            >
                                <Text style={[styles.segmentText, isActive && styles.segmentTextActive]}>
                                    {opt.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            {/* พื้นที่วาดกราฟ SVG */}
            <View onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)} style={{ width: '100%' }}>
                {containerWidth > 0 && (
                    <Svg width={containerWidth} height={height}>
                        {/* วาดเส้นตารางแนวนอนและตัวเลขแกน Y */}
                        {ticks.map((v, i) => (
                            <React.Fragment key={`tick-${i}`}>
                                <Line x1={pad.left} x2={containerWidth - pad.right} y1={getY(v)} y2={getY(v)} stroke="#F1F5F9" strokeWidth={1} />
                                <SvgText x={pad.left - 6} y={getY(v) + 3} fontSize="10" fill="#94A3B8" textAnchor="end">
                                    {Math.round(v)}
                                </SvgText>
                            </React.Fragment>
                        ))}

                        {/* วาดเส้นกราฟเชื่อมจุดข้อมูล */}
                        {points.length > 1 && (
                            <Polyline
                                points={points.map((p) => `${p.cx},${p.cy}`).join(' ')}
                                fill="none"
                                stroke="#2563EB"
                                strokeWidth={2}
                                strokeLinejoin="round"
                                strokeLinecap="round"
                            />
                        )}

                        {/* วาดจุดวงกลม ตัวเลขน้ำหนัก และวันที่ใต้แกน X */}
                        {points.map((p, i) => {
                            const isSelected = selectedIndex === i; // เช็คว่าจุดนี้กำลังถูกแตะเลือกอยู่ไหม
                            const showText = n <= 8 || i === 0 || i === n - 1 || isSelected; // กำหนดการแสดงตัวเลขบนจุด

                            return (
                                <React.Fragment key={`pt-${i}`}>
                                    <Circle
                                        cx={p.cx}
                                        cy={p.cy}
                                        r={isSelected ? 6 : 4.5}
                                        fill={isSelected ? '#2563EB' : '#FFFFFF'}
                                        stroke="#2563EB"
                                        strokeWidth={2}
                                        onPress={() => setSelectedIndex(i)}
                                    />

                                    {showText && (
                                        <SvgText
                                            x={p.cx}
                                            y={p.cy - 8}
                                            fontSize="10"
                                            fontWeight={isSelected ? 'bold' : '600'}
                                            fill={isSelected ? '#1E40AF' : '#2563EB'}
                                            textAnchor="middle"
                                        >
                                            {p.w.toFixed(1)}
                                        </SvgText>
                                    )}

                                    {(n <= 7 || i % Math.ceil(n / 6) === 0 || i === n - 1) && (
                                        <SvgText x={p.cx} y={height - 8} fontSize="9" fill="#64748B" textAnchor="middle">
                                            {labelOf(p)}
                                        </SvgText>
                                    )}
                                </React.Fragment>
                            );
                        })}
                    </Svg>
                )}
            </View>
        </View>
    );
}

// Component กราฟแท่งแสดงจำนวนครั้งการเข้ารับบริการแยกตามประเภท
export function ServiceBarChart({ items }) {
    const [width, setWidth] = useState(0); // ความกว้างของกล่องกราฟ
    const height = 180; // ความสูงของกราฟ
    const pad = { top: 16, right: 16, bottom: 28, left: 28 }; // ระยะขอบภายในพื้นที่วาดกราฟ

    const list = items || [];
    const total = list.reduce((sum, i) => sum + i.count, 0); // นับจำนวนครั้งรวมทั้งหมด

    // คำนวณสเกลแกน Y ตามจำนวนครั้งสูงสุด
    const maxCount = Math.max(1, ...list.map((i) => i.count));
    const steps = Math.min(maxCount, 4);
    const tickMax = Math.ceil(maxCount / steps) * steps;
    const ticks = Array.from({ length: steps + 1 }, (_, i) => (tickMax / steps) * i);

    const innerW = Math.max(width - pad.left - pad.right, 1); // ความกว้างพื้นที่วาดกราฟด้านใน
    const innerH = height - pad.top - pad.bottom; // ความสูงพื้นที่วาดกราฟด้านใน
    const y = (v) => pad.top + innerH - (v / tickMax) * innerH; // คำนวณพิกัดแนวตั้ง
    const slot = innerW / Math.max(list.length, 1); // ความกว้างช่องของแต่ละแท่ง
    const barW = Math.min(32, slot * 0.45); // ความกว้างของแท่งกราฟ

    // ส่วนของ UI กราฟแท่ง
    return (
        <View>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ width: '100%' }}>
                {width > 0 && (
                    <Svg width={width} height={height}>
                        {/* วาดเส้นตารางแนวนอนและตัวเลขแกน Y */}
                        {ticks.map((v, i) => (
                            <React.Fragment key={`tick-${i}`}>
                                <Line x1={pad.left} x2={width - pad.right} y1={y(v)} y2={y(v)} stroke="#F1F5F9" strokeWidth={1} />
                                <SvgText x={pad.left - 6} y={y(v) + 3} fontSize="10" fill="#94A3B8" textAnchor="end">
                                    {String(v)}
                                </SvgText>
                            </React.Fragment>
                        ))}

                        {/* วาดแท่งกราฟ ตัวเลขจำนวนครั้ง และชื่อประเภทบริการ */}
                        {list.map((item, i) => {
                            const cx = pad.left + slot * i + slot / 2; // จุดกึ่งกลางแนวนอนของแท่ง
                            const barH = (item.count / tickMax) * innerH; // ความสูงของแท่งกราฟ
                            return (
                                <React.Fragment key={`bar-${i}`}>
                                    {item.count > 0 && (
                                        <>
                                            <Rect x={cx - barW / 2} y={y(item.count)} width={barW} height={barH} rx={4} fill="#10B981" />
                                            <SvgText x={cx} y={y(item.count) - 4} fontSize="10" fill="#047857" fontWeight="bold" textAnchor="middle">
                                                {String(item.count)}
                                            </SvgText>
                                        </>
                                    )}
                                    <SvgText x={cx} y={height - 8} fontSize="10" fill="#64748B" textAnchor="middle">
                                        {item.label}
                                    </SvgText>
                                </React.Fragment>
                            );
                        })}
                    </Svg>
                )}
            </View>
            {/* แสดงข้อความแจ้งเตือนกรณีไม่เคยเข้ารับบริการเลย */}
            {total === 0 && <Text style={styles.emptyText}>ยังไม่มีประวัติการเข้ารับบริการ</Text>}
        </View>
    );
}

// ส่วนกำหนดสไตล์
const styles = StyleSheet.create({
    chartWrapper: { width: '100%' }, // กล่องครอบกราฟน้ำหนัก
    emptyText: { textAlign: 'center', color: '#94A3B8', fontSize: 13, paddingVertical: 16 }, // ข้อความตอนไม่มีข้อมูล
    unitTextLabel: { color: '#64748B', fontSize: 11, fontWeight: '500' }, // ป้ายหน่วยน้ำหนัก (กก.)

    headerRow: {
        flexDirection: 'row', // จัดเรียงแนวนอน
        justifyContent: 'space-between', // กระจายซ้าย-ขวา
        alignItems: 'center', // จัดกึ่งกลางแนวตั้ง
        marginBottom: 10, // ระยะห่างด้านล่าง
    },

    segmentedControl: {
        flexDirection: 'row', // จัดปุ่มเลือกช่วงเวลาแนวนอน
        backgroundColor: '#F1F5F9', // พื้นหลังแถบปุ่มสีเทาอ่อน
        borderRadius: 8, // มุมโค้ง
        padding: 2, // ระยะห่างขอบใน
    },
    segmentBtn: {
        paddingHorizontal: 8, // ระยะห่างซ้ายขวา
        paddingVertical: 6, // ระยะห่างบนล่าง
        borderRadius: 6, // มุมโค้ง
        justifyContent: 'center', // จัดกึ่งกลางแนวตั้ง
        alignItems: 'center', // จัดกึ่งกลางแนวนอน
    },
    segmentBtnActive: {
        backgroundColor: '#FFFFFF', // พื้นหลังสีขาวเมื่อปุ่มถูกเลือก
        shadowColor: '#000', // สีเงา
        shadowOpacity: 0.08, // ความจางเงา
        shadowRadius: 2, // รัศมีเงา
        elevation: 1, // เงาบน Android
    },
    segmentText: {
        fontSize: 10, // ขนาดตัวอักษรปุ่มปกติ
        color: '#64748B', // สีตัวอักษรปุ่มปกติ
        fontWeight: '500',
    },
    segmentTextActive: {
        color: '#2563EB', // สีตัวอักษรปุ่มที่ถูกเลือก
        fontWeight: 'bold',
    },
});