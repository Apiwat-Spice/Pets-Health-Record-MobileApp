// ไฟล์: PetUtils.js (รวมฟังก์ชันช่วยเหลือสำหรับการแปลงวันที่ อายุ น้ำหนัก และข้อมูลสัตว์เลี้ยง)

// อาเรย์ชื่อย่อเดือนภาษาไทยทั้ง 12 เดือน
const THAI_MONTHS = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
];

// คำนวณอายุจากวันเกิด (short=true แสดงเฉพาะปี / short=false แสดงปีและเดือน)
export const calcAge = (birthdate, short = false) => {
    if (!birthdate) return '-';
    const b = new Date(`${String(birthdate).slice(0, 10)}T00:00:00`); // แปลงวันเกิดเป็น Date Object
    if (isNaN(b.getTime())) return '-';

    const now = new Date(); // วันที่ปัจจุบัน
    let years = now.getFullYear() - b.getFullYear(); // คำนวณส่วนต่างปี
    let months = now.getMonth() - b.getMonth(); // คำนวณส่วนต่างเดือน
    if (now.getDate() < b.getDate()) months -= 1; // หักออก 1 เดือนหากยังไม่ถึงวันเกิดในเดือนนี้
    if (months < 0) {
        years -= 1;
        months += 12;
    }
    if (years < 0) return '-';
    if (years === 0) return months <= 0 ? 'ไม่ถึง 1 เดือน' : `${months} เดือน`; // กรณีอายุน้อยกว่า 1 ปี
    if (short || months === 0) return `${years} ปี`; // แสดงเฉพาะจำนวนปี
    return `${years} ปี ${months} เดือน`; // แสดงทั้งปีและเดือน
};

// จัดรูปแบบน้ำหนักให้แสดงหน่วย "กก."
export const formatWeight = (weight) => {
    if (weight === null || weight === undefined || weight === '') return '-';
    const n = Number(weight);
    if (!isFinite(n)) return '-';
    return `${parseFloat(n.toFixed(2))} กก.`; // ตัดทศนิยมส่วนเกินและต่อท้ายด้วยหน่วย กก.
};

// แปลงวันที่จากฐานข้อมูลเป็นรูปแบบวันที่ภาษาไทย (เช่น 16 พ.ย. 2569)
export const formatThaiDate = (dateString) => {
    if (!dateString) return '-';
    const cleanStr = String(dateString).trim();

    // กรณีขึ้นต้นด้วย YYYY-MM-DD (เช่น 2026-11-16 หรือ 2026-11-16 00:00:00)
    const ymdMatch = cleanStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (ymdMatch && !cleanStr.includes('T')) {
        const year = Number(ymdMatch[1]);
        const monthIndex = Number(ymdMatch[2]) - 1;
        const day = Number(ymdMatch[3]);
        if (monthIndex >= 0 && monthIndex <= 11) {
            const thaiYear = year < 2400 ? year + 543 : year; // แปลง ค.ศ. เป็น พ.ศ.
            return `${day} ${THAI_MONTHS[monthIndex]} ${thaiYear}`;
        }
    }

    // กรณีเป็น ISO Timestamp (เช่น 2026-11-15T17:00:00.000Z)
    const date = new Date(cleanStr);
    if (isNaN(date.getTime())) return cleanStr;

    const day = date.getDate();
    const month = THAI_MONTHS[date.getMonth()];
    const buddhistYear = date.getFullYear() + 543;
    return `${day} ${month} ${buddhistYear}`;
};

// แปลงชื่อบริการจากภาษาอังกฤษเป็นภาษาไทย
export const translateTitle = (title, fallback = 'เข้ารับบริการ') => {
    switch (title) {
        case 'Health Checkup': return 'ตรวจสุขภาพประจำปี';
        case 'Vaccination': return 'ฉีดวัคซีน';
        case 'Sick Visit / Consultation': return 'ตรวจรักษาอาการป่วย';
        case 'Spay / Neuter': return 'ทำหมัน';
        case 'Grooming': return 'อาบน้ำตัดขน';
        case 'Bathing': return 'อาบน้ำ';
        case 'Haircut': return 'ตัดขน';
        case 'Boarding': return 'ฝากเลี้ยงสัตว์เลี้ยง';
        case 'Grooming / Boarding': return 'อาบน้ำตัดขน / ฝากเลี้ยง';
        default: return title || fallback;
    }
};

// แปลงค่าเพศเป็นข้อความพร้อมสัญลักษณ์
export const sexLabel = (sex) => ({ male: 'เพศผู้ ♂', female: 'เพศเมีย ♀' }[sex] || 'ไม่ระบุ');

// แยกข้อควรระวัง / แพ้ยา เป็นรายการ (รองรับการคั่นด้วยบรรทัดใหม่, เครื่องหมายคอมมา หรือเครื่องหมายวรรคตอน)
export const splitCautions = (detail) =>
    String(detail || '')
        .split(/[\n,;，、]+/) // แยกข้อความตามตัวคั่น
        .map((s) => s.trim()) // ตัดช่องว่างหัวท้าย
        .filter(Boolean); // กรองค่าว่างออก

// แปลงชนิดสัตว์เป็นอิโมจิ
export const animalEmoji = (type) => {
    if (!type) return '🐾';
    const t = String(type).toLowerCase();
    if (t.includes('แมว') || t.includes('cat')) return '🐱';
    if (t.includes('สุนัข') || t.includes('หมา') || t.includes('dog')) return '🐶';
    if (t.includes('นก') || t.includes('bird')) return '🐦';
    if (t.includes('กระต่าย') || t.includes('rabbit')) return '🐰';
    return '🐾'; // อิโมจิอุ้งเท้าเริ่มต้นหากไม่ตรงกับชนิดด้านบน
};