const supabase = require("../config/supabase");
const cloudinary = require("cloudinary").v2;

// ตั้งค่าการเชื่อมต่อ Cloudinary สำหรับอัปโหลดและลบรูปภาพสัตว์เลี้ยง
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

/* ดึงรายการสัตว์เลี้ยงทั้งหมดตามรหัสเจ้าของสัตว์เลี้ยง */
exports.getPetsByOwnerId = async (req, res) => {
    try {
        const ownerId = req.params.ownerId; // รับรหัสเจ้าของสัตว์เลี้ยง

        const { data, error } = await supabase
            .from("pets")
            .select("*")
            .eq("pet_owner_id", ownerId);

        if (error) throw error;

        return res.status(200).json(data);
    } catch (error) {
        return res.status(500).json({ message: "เกิดข้อผิดพลาดในการดึงข้อมูลสัตว์เลี้ยง" });
    }
};

/* ดึงรายการสัตว์เลี้ยงพร้อมดึงค่าน้ำหนักล่าสุดจากประวัติการตรวจรักษามาอัปเดตให้อัตโนมัติ */
exports.getPetsByOwner = async (req, res) => {
    try {
        const { owner_id } = req.params;

        // ดึงข้อมูลสัตว์เลี้ยงทั้งหมดของเจ้าของเรียงตามวันที่สร้างล่าสุด
        const { data: pets, error } = await supabase
            .from("pets")
            .select("*")
            .eq("pet_owner_id", owner_id)
            .order('created_at', { ascending: false });

        if (error) {
            console.error("Fetch Pets Error:", error);
            return res.status(500).json({ message: "ไม่สามารถดึงข้อมูลสัตว์เลี้ยงได้" });
        }

        if (!pets || pets.length === 0) {
            return res.status(200).json({ pets: [] });
        }

        // ค้นหารายการนัดหมายทั้งหมดของสัตว์เลี้ยงกลุ่มนี้
        const petIds = pets.map(p => p.pet_id);
        const { data: appts } = await supabase
            .from("appointments")
            .select("appointment_id, pet_id")
            .in("pet_id", petIds);

        const apptPetMap = Object.fromEntries((appts || []).map(a => [a.appointment_id, a.pet_id]));
        const apptIds = Object.keys(apptPetMap);

        // ค้นหาน้ำหนักที่บันทึกไว้ล่าสุดจากประวัติการเข้ารับบริการ (visit_records)
        let latestWeightMap = {};
        if (apptIds.length > 0) {
            const { data: visits } = await supabase
                .from("visit_records")
                .select("appointment_id, weight")
                .in("appointment_id", apptIds)
                .not("weight", "is", null)
                .order("visit_date", { ascending: false })
                .order("visit_time", { ascending: false });

            if (visits) {
                for (const v of visits) {
                    const pid = apptPetMap[v.appointment_id];
                    // เก็บค่าน้ำหนักแรกที่พบ (ซึ่งเป็นครั้งล่าสุด) ของสัตว์เลี้ยงแต่ละตัว
                    if (pid && latestWeightMap[pid] === undefined && Number(v.weight) > 0) {
                        latestWeightMap[pid] = Number(v.weight);
                    }
                }
            }
        }

        // อัปเดตค่าน้ำหนักล่าสุดลงในข้อมูลสัตว์เลี้ยงแต่ละตัวก่อนส่งกลับ
        const updatedPets = pets.map(p => ({
            ...p,
            weight: latestWeightMap[p.pet_id] !== undefined ? latestWeightMap[p.pet_id] : p.weight
        }));

        return res.status(200).json({ pets: updatedPets });

    } catch (error) {
        console.error("Server Error:", error);
        return res.status(500).json({ message: "เกิดข้อผิดพลาดที่เซิร์ฟเวอร์" });
    }
};

/* คำนวณเวลาปัจจุบันของประเทศไทย (UTC+7) */
const bangkokNow = () => {
    const shifted = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString();
    return { date: shifted.slice(0, 10), time: shifted.slice(11, 19) };
};

/* รวมชื่อและนามสกุลเป็นข้อความเดียวกัน */
const fullName = (row) => (row ? `${row.first_name || ''} ${row.last_name || ''}`.trim() : '');

/* จัดหมวดหมู่บริการทางการแพทย์เพื่อใช้แสดงสถิติและตัวกรอง */
const classifyVisit = (appt, visit) => {
    const title = String(appt?.title || '').trim();
    switch (title) {
        case 'Health Checkup': return 'checkup';
        case 'Vaccination': return 'vaccine';
        case 'Sick Visit / Consultation': return 'consultation';
        case 'Spay / Neuter': return 'neuter';
        case 'Grooming':
        case 'Bathing':
        case 'Haircut':
        case 'Boarding':
        case 'Grooming / Boarding': return 'grooming';

        default: {
            // กรณีชื่อหัวข้อไม่ตรงค่ามาตรฐาน ให้วิเคราะห์จากคำสำคัญในรายละเอียดการรักษา
            const text = `${appt?.type || ''} ${visit?.treatment || ''} ${visit?.diagnosis || ''}`.toLowerCase();
            if (/วัคซีน|vaccin/.test(text)) return 'vaccine';
            if (/ตรวจสุขภาพ|health checkup/.test(text)) return 'checkup';
            if (/ป่วย|consultation|sick/.test(text)) return 'consultation';
            if (/ทำหมัน|neuter|spay/.test(text)) return 'neuter';
            if (/อาบน้ำ|ตัดขน|grooming|boarding|bath|haircut/.test(text)) return 'grooming';
            return 'other';
        }
    }
};

/* อัปโหลดรูปภาพ Buffer ไปยังระบบ Cloudinary */
const uploadBufferToCloudinary = (buffer, folderName) =>
    new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "Pet/PetProfile",
                resource_type: "image"
            },
            (err, result) => (err ? reject(err) : resolve(result))
        );
        stream.end(buffer);
    });

/* ดึงข้อมูลรายละเอียดของสัตว์เลี้ยง สถิติ ประวัติสุขภาพ และกำหนดการนัดหมาย */
exports.getPetDetail = async (req, res) => {
    try {
        const petId = Number(req.params.petId);
        const ownerId = Number(req.query.ownerId);
        if (!petId || !ownerId) return res.status(400).json({ message: "ข้อมูลไม่ครบถ้วน" });

        // ดึงชื่อคลินิกหลัก
        const FIXED_CLINIC_ID = 2;
        const { data: clinicData } = await supabase
            .from("clinics")
            .select("clinic_name")
            .eq("clinic_id", FIXED_CLINIC_ID)
            .maybeSingle();
        const clinicName = clinicData?.clinic_name || 'Happy Paws Clinic';

        // ตรวจสอบและดึงข้อมูลโปรไฟล์สัตว์เลี้ยง
        const { data: pet, error: petError } = await supabase
            .from("pets")
            .select("*")
            .eq("pet_id", petId)
            .eq("pet_owner_id", ownerId)
            .maybeSingle();
        if (petError) throw petError;
        if (!pet) return res.status(404).json({ message: "ไม่พบข้อมูลสัตว์เลี้ยง" });

        // ดึงรายการนัดหมายทั้งหมดของสัตว์เลี้ยงตัวนี้
        const { data: apptRows, error: apptError } = await supabase
            .from("appointments")
            .select("appointment_id, vet_id, appointment_date, appointment_time, type, title, detail, status")
            .eq("pet_id", petId);
        if (apptError) throw apptError;
        const appts = apptRows || [];
        const apptById = Object.fromEntries(appts.map((a) => [a.appointment_id, a]));

        // คัดกรองรายการนัดหมายล่วงหน้าที่ได้รับการยืนยันแล้ว (confirmed)
        const now = bangkokNow();
        const upcoming = appts
            .filter((a) =>
                ["confirmed"].includes(a.status) &&
                (a.appointment_date > now.date || (a.appointment_date === now.date && a.appointment_time >= now.time))
            )
            .sort((a, b) => `${a.appointment_date} ${a.appointment_time}`.localeCompare(`${b.appointment_date} ${b.appointment_time}`))
            .map((a) => ({
                appointment_id: a.appointment_id,
                title: a.title,
                detail: a.detail,
                status: a.status,
                appointment_date: a.appointment_date,
                appointment_time: a.appointment_time,
            }));

        // ดึงประวัติการรักษาทั้งหมด (visit_records)
        let visits = [];
        if (appts.length > 0) {
            const apptIds = appts.map((a) => a.appointment_id);
            const { data: visitRows, error: visitError } = await supabase
                .from("visit_records")
                .select("visit_id, appointment_id, clinic_staff_id, visit_date, visit_time, weight, symptoms, diagnosis, treatment, note")
                .in("appointment_id", apptIds)
                .order("visit_date", { ascending: false });

            if (visitError) {
                console.error("Get Visit Records Error:", visitError);
            } else {
                visits = visitRows || [];
            }
        }

        // ดึงรายชื่อสัตวแพทย์ที่เกี่ยวข้องกับประวัติการรักษา
        const vetIds = [...new Set(visits.map((v) => apptById[v.appointment_id]?.vet_id).filter(Boolean))];
        let vetMap = {};
        if (vetIds.length > 0) {
            const { data: vets, error: vetError } = await supabase
                .from("vets")
                .select("vet_id, first_name, last_name")
                .in("vet_id", vetIds);
            if (!vetError && vets) {
                vetMap = Object.fromEntries(vets.map((v) => [v.vet_id, v]));
            }
        }

        // คำนวณสถิติการใช้บริการแต่ละประเภทและจัดรูปแบบรายการประวัติ
        const stats = { checkup: 0, vaccine: 0, consultation: 0, neuter: 0, grooming: 0, other: 0 };

        const history = visits.map((v) => {
            const appt = apptById[v.appointment_id];
            const category = classifyVisit(appt, v);
            stats[category] += 1;

            return {
                visit_id: v.visit_id,
                appointment_id: v.appointment_id,
                visit_date: v.visit_date,
                visit_time: v.visit_time,
                title: appt?.title || v.treatment || "เข้ารับบริการ",
                category,
                symptoms: v.symptoms,
                diagnosis: v.diagnosis,
                treatment: v.treatment,
                note: v.note,
                weight: v.weight != null ? Number(v.weight) : null,
                vet_name: fullName(vetMap[appt?.vet_id]) || null,
                clinic_name: clinicName
            };
        });

        // สร้างข้อมูลกราฟแนวโน้มน้ำหนักโดยรวมค่าน้ำหนักตั้งต้นเข้ากับประวัติการชั่งน้ำหนัก
        let weightTrend = visits
            .filter((v) => v.weight !== null && v.weight !== undefined && Number(v.weight) > 0)
            .map((v) => ({ date: v.visit_date, weight: Number(v.weight) }));

        if (pet.weight !== null && pet.weight !== undefined && Number(pet.weight) > 0) {
            const initialDate = pet.created_at ? pet.created_at.slice(0, 10) : '2025-01-01';

            const hasSameDate = weightTrend.some(item => item.date === initialDate);
            if (!hasSameDate) {
                weightTrend.push({ date: initialDate, weight: Number(pet.weight) });
            }
        }

        weightTrend.sort((a, b) => a.date.localeCompare(b.date)); // เรียงข้อมูลกราฟตามวันที่จากเก่าไปใหม่

        return res.status(200).json({
            pet,
            upcoming,
            history,
            weightTrend: weightTrend.length > 0 ? weightTrend : (pet.weight ? [{ date: pet.created_at?.slice(0, 10) || '2026-01-01', weight: Number(pet.weight) }] : []),
            stats
        });

    } catch (error) {
        console.error("Get Pet Detail Error:", error);
        return res.status(500).json({ message: "เกิดข้อผิดพลาดในการดึงข้อมูลสัตว์เลี้ยง" });
    }
};

const SEX_VALUES = ["male", "female", "unknown"]; // ค่าเพศที่อนุญาตในระบบ

/* อัปเดตข้อมูลรายละเอียดส่วนตัว สายพันธุ์ น้ำหนัก เพศ และรูปภาพของสัตว์เลี้ยง */
exports.updatePet = async (req, res) => {
    try {
        const petId = Number(req.params.pet_id);
        const body = req.body || {};
        const ownerId = Number(body.pet_owner_id);
        if (!petId || !ownerId) return res.status(400).json({ message: "ข้อมูลไม่ครบถ้วน" });

        // ตรวจสอบว่าสัตว์เลี้ยงมีอยู่จริงและเป็นของเจ้าของคนนี้
        const { data: current, error: findError } = await supabase
            .from("pets")
            .select("pet_id, pet_image_public_id")
            .eq("pet_id", petId)
            .eq("pet_owner_id", ownerId)
            .maybeSingle();
        if (findError) throw findError;
        if (!current) return res.status(404).json({ message: "ไม่พบข้อมูลสัตว์เลี้ยง" });

        const updates = {};

        // ตรวจสอบและเตรียมอัปเดตชื่อสัตว์เลี้ยง
        if (body.pet_name !== undefined) {
            const name = String(body.pet_name).trim();
            if (!name || name.length > 100) {
                return res.status(400).json({ message: "กรุณากรอกชื่อสัตว์เลี้ยง (ไม่เกิน 100 ตัวอักษร)" });
            }
            updates.pet_name = name;
        }

        // ตรวจสอบและเตรียมอัปเดตสายพันธุ์
        if (body.species !== undefined) {
            const species = String(body.species).trim();
            if (species.length > 100) return res.status(400).json({ message: "พันธุ์ยาวเกินไป" });
            updates.species = species || null;
        }

        // ตรวจสอบและเตรียมอัปเดตเพศ
        if (body.sex !== undefined) {
            if (!SEX_VALUES.includes(body.sex)) return res.status(400).json({ message: "เพศไม่ถูกต้อง" });
            updates.sex = body.sex;
        }

        // ตรวจสอบรูปแบบวันเกิดและความถูกต้องของวันที่ (ต้องไม่เป็นอนาคต)
        if (body.birthdate !== undefined) {
            const b = String(body.birthdate).trim();
            if (b === "") {
                updates.birthdate = null;
            } else {
                const valid = /^\d{4}-\d{2}-\d{2}$/.test(b) && new Date(`${b}T00:00:00Z`).toISOString().slice(0, 10) === b;
                if (!valid) return res.status(400).json({ message: "รูปแบบวันเกิดไม่ถูกต้อง" });
                if (b > bangkokNow().date) return res.status(400).json({ message: "วันเกิดต้องไม่เป็นวันในอนาคต" });
                updates.birthdate = b;
            }
        }

        // ตรวจสอบความถูกต้องของน้ำหนัก
        if (body.weight !== undefined) {
            const w = String(body.weight).trim();
            if (w === "") {
                updates.weight = null;
            } else {
                const n = Number(w);
                if (!Number.isFinite(n) || n < 0 || n > 9999.99) {
                    return res.status(400).json({ message: "น้ำหนักไม่ถูกต้อง" });
                }
                updates.weight = Math.round(n * 100) / 100;
            }
        }

        // เตรียมอัปเดตรายละเอียด/ข้อควรระวัง
        if (body.detail !== undefined) {
            updates.detail = String(body.detail).trim() || null;
        }

        // เตรียมอัปเดตสถานะการทำหมัน
        if (body.sterilization !== undefined) {
            updates.sterilization = body.sterilization === true || body.sterilization === "true";
        }

        // หากมีการส่งไฟล์รูปภาพใหม่มา ให้อัปโหลดขึ้น Cloudinary
        let uploaded = null;
        if (req.file) {
            try {
                uploaded = await uploadBufferToCloudinary(req.file.buffer, "pets");
            } catch (uploadError) {
                console.error("Cloudinary Upload Error:", uploadError);
                return res.status(500).json({ message: "อัปโหลดรูปภาพไม่สำเร็จ" });
            }
            updates.pet_image_url = uploaded.secure_url;
            updates.pet_image_public_id = uploaded.public_id;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ message: "ไม่มีข้อมูลที่ต้องการแก้ไข" });
        }

        // บันทึกการเปลี่ยนแปลงลงตาราง pets
        const { data: updated, error: updateError } = await supabase
            .from("pets")
            .update(updates)
            .eq("pet_id", petId)
            .eq("pet_owner_id", ownerId)
            .select()
            .single();

        if (updateError) {
            console.error("Update Pet Error:", updateError);
            // หากอัปเดตฐานข้อมูลไม่สำเร็จ ให้ลบรูปใหม่ที่เพิ่งอัปโหลดขึ้น Cloudinary ทิ้ง
            if (uploaded) cloudinary.uploader.destroy(uploaded.public_id).catch(() => { });
            return res.status(500).json({ message: "ไม่สามารถแก้ไขข้อมูลสัตว์เลี้ยงได้" });
        }

        // ลบรูปภาพโปรไฟล์เก่าบน Cloudinary เพื่อประหยัดพื้นที่จัดเก็บ
        if (uploaded && current.pet_image_public_id) {
            try {
                await cloudinary.uploader.destroy(current.pet_image_public_id);
            } catch (e) {
                console.error("ลบรูปเก่าไม่สำเร็จ:", e);
            }
        }

        return res.status(200).json({ message: "แก้ไขข้อมูลสัตว์เลี้ยงสำเร็จ", pet: updated });
    } catch (error) {
        console.error("Update Pet Server Error:", error);
        return res.status(500).json({ message: "เกิดข้อผิดพลาดที่เซิร์ฟเวอร์" });
    }
};

/* ดึงข้อมูลสรุปภาพรวมสำหรับหน้าแดชบอร์ดหลักของแอปพลิเคชัน */
exports.getDashboardSummary = async (req, res) => {
    try {
        const ownerId = Number(req.params.owner_id);
        if (!ownerId) return res.status(400).json({ message: "ข้อมูลไม่ครบถ้วน" });

        const FIXED_CLINIC_ID = 2;

        // ดึงรายชื่อสัตว์เลี้ยงทั้งหมดของเจ้าของ
        const { data: pets, error: petsError } = await supabase
            .from("pets")
            .select("pet_id, pet_name")
            .eq("pet_owner_id", ownerId);
        if (petsError) throw petsError;

        const petIds = pets.map(p => p.pet_id);
        const petMap = Object.fromEntries(pets.map(p => [p.pet_id, p.pet_name]));

        // ดึงชื่อคลินิกหลัก
        const { data: clinicData } = await supabase
            .from("clinics")
            .select("clinic_name")
            .eq("clinic_id", FIXED_CLINIC_ID)
            .single();
        const clinicName = clinicData?.clinic_name || 'Happy Paws Clinic';

        if (petIds.length === 0) {
            return res.status(200).json({ petCount: 0, pendingCount: 0, historyCount: 0, upcoming: null, recentHistories: [] });
        }

        // ดึงรายการนัดหมายทั้งหมดเพื่อคำนวณจำนวนรออนุมัติและหานัดหมายถัดไปที่ใกล้ที่สุด
        const { data: appts, error: apptsError } = await supabase
            .from("appointments")
            .select("*")
            .in("pet_id", petIds);
        if (apptsError) throw apptsError;

        const pendingCount = appts.filter(a => a.status === "pending").length; // นับจำนวนรายการที่รออนุมัติ
        const now = bangkokNow();

        // หานัดหมายที่ได้รับการยืนยันแล้วและใกล้ถึงเวลาปัจจุบันที่สุด 1 รายการ
        const upcoming = appts
            .filter(a => a.status === "confirmed" &&
                (a.appointment_date > now.date || (a.appointment_date === now.date && a.appointment_time >= now.time)))
            .sort((a, b) => `${a.appointment_date} ${a.appointment_time}`.localeCompare(`${b.appointment_date} ${b.appointment_time}`))[0];

        // ดึงประวัติการรักษาล่าสุด 2 รายการและนับจำนวนประวัติทั้งหมด
        const apptIds = appts.map(a => a.appointment_id);
        let recentHistories = [];
        let historyCount = 0;

        if (apptIds.length > 0) {
            const { data: visits, error: visitError } = await supabase
                .from("visit_records")
                .select("*, appointments(pet_id, title, vet_id)")
                .in("appointment_id", apptIds)
                .order("visit_date", { ascending: false })
                .order("visit_time", { ascending: false });

            if (!visitError && visits && visits.length > 0) {
                historyCount = visits.length;

                const latestVisits = visits.slice(0, 2); // เลือกเฉพาะ 2 รายการล่าสุด

                for (const latestVisit of latestVisits) {
                    const appt = appts.find(a => a.appointment_id === latestVisit.appointment_id);

                    let vetName = null;
                    if (appt?.vet_id) {
                        const { data: vetData } = await supabase
                            .from("vets")
                            .select("first_name, last_name")
                            .eq("vet_id", appt.vet_id)
                            .maybeSingle();
                        if (vetData) {
                            // ใช้ชื่อ-นามสกุลโดยไม่ใส่คำนำหน้า
                            vetName = `${vetData.first_name} ${vetData.last_name || ''}`.trim();
                        }
                    }

                    recentHistories.push({
                        ...latestVisit,
                        pet_id: appt?.pet_id,
                        pet_name: petMap[appt?.pet_id],
                        vet_name: vetName || 'ไม่ระบุสัตวแพทย์',
                        clinic_name: clinicName
                    });
                }
            }
        }

        // ส่งข้อมูลสรุปทั้งหมดกลับไปแสดงบน Dashboard
        return res.status(200).json({
            petCount: pets.length,
            pendingCount,
            historyCount,
            upcoming: upcoming ? { ...upcoming, pet_name: petMap[upcoming.pet_id], clinic_name: clinicName } : null,
            recentHistories
        });

    } catch (error) {
        console.error("Dashboard Summary Error:", error);
        return res.status(500).json({ message: "เกิดข้อผิดพลาดในการดึงข้อมูลแดชบอร์ด" });
    }
};

/* รีเซ็ตและสร้างรหัส QR Code ใหม่สำหรับประจำตัวสัตว์เลี้ยง */
exports.resetQrCode = async (req, res) => {
    try {
        const petId = Number(req.params.pet_id); // รหัสสัตว์เลี้ยงที่ต้องการรีเซ็ต QR Code
        if (!petId) return res.status(400).json({ message: "ไม่พบรหัสสัตว์เลี้ยง" });

        // สร้างรหัส QR Code ใหม่ที่ไม่ซ้ำเดิมจากรหัสสัตว์เลี้ยง เวลาปัจจุบัน และตัวอักษรสุ่ม
        const newQrCode = `PET-${petId}-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

        // บันทึกรหัส QR Code ใหม่ทับของเดิมลงในตาราง pets
        const { data, error } = await supabase
            .from("pets")
            .update({ qr_code: newQrCode })
            .eq("pet_id", petId)
            .select()
            .single();

        if (error) throw error;

        return res.status(200).json({
            message: "รีเซ็ต QR Code สำเร็จ",
            qr_code: newQrCode,
            pet: data
        });
    } catch (error) {
        console.error("Reset QR Error:", error);
        return res.status(500).json({ message: "เกิดข้อผิดพลาดในการรีเซ็ต QR Code" });
    }
};